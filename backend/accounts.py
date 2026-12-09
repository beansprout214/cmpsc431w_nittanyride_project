import hashlib
import sqlite3
from contextlib import closing
from typing import Annotated, Literal

from argon2.exceptions import InvalidHashError, VerifyMismatchError
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=25)]
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]


EMAIL_REFERENCES = (
    ('Rider', 'rider_email_address'),
    ('Driver', 'driver_email_address'),
    ('Support_Staff', 'support_email_address'),
    ('Home_Address', 'account_email_address'),
    ('Payment_Information', 'rider_email_address'),
    ('Vehicle_Information', 'driver_email_address'),
    ('Ride_Offerings', 'driver_email_address'),
    ('Ride_Requests', 'rider_email_address'),
    ('Ride_Type_Application', 'driver_email_address'),
    ('Ride_Type_Application', 'support_email_address'),
    ('Lost_Report_Table', 'rider_email_address'),
    ('Lost_Report_Table', 'driver_email_address'),
    ('Cancellation_Table', 'assigned_support_email_address'),
)


class EmailChange(BaseModel):
    current_email: EmailStr
    new_email: EmailStr


class PersonalDetails(BaseModel):
    model_config = ConfigDict(extra='forbid')
    first_name: Name
    last_name: Name
    phone_number: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] = ''


class Registration(PersonalDetails):
    email: EmailStr
    password: NewPassword
    role: Literal['rider', 'driver']


class ProfileEdit(PersonalDetails):
    current_password: str = ''
    new_password: NewPassword | None = None


def session_identity(password_hash):
    # Each account has its own salted Argon2 hash, even when two passwords match.
    return hashlib.sha256(password_hash.encode()).hexdigest()


def current_account(request, db):
    email = request.session.get('email')
    if email:
        query = 'SELECT password FROM User WHERE email_address = ?'
        row = db.execute(query, (email,)).fetchone()
        if row and request.session.get('identity') == session_identity(row[0]):
            return email
    request.session.clear()
    return None


def signed_email(request):
    email = request.session.get('email')
    if not email:
        raise HTTPException(401, 'Sign in to see your profile.')
    return email


def account_routes(get_db, ph):
    router = APIRouter(prefix='/api')

    def available_email(db, value):
        email = str(value).strip().lower()
        if len(email) > 30:
            raise HTTPException(422, 'Use an email address of up to 30 characters.')
        query = 'SELECT 1 FROM User WHERE email_address = ? COLLATE NOCASE'
        if db.execute(query, (email,)).fetchone():
            raise HTTPException(409, 'That email address is already in use.')
        return email


    @router.post('/register', status_code=201)
    def register(body: Registration):
        add_user = 'INSERT INTO User (email_address,password,first_name,last_name,phone_number) VALUES (?,?,?,?,?)'
        add_rider = 'INSERT INTO Rider (rider_email_address) VALUES (?)'
        add_driver = "INSERT INTO Driver (driver_email_address, availability) VALUES (?, 'Available')"
        password_hash = ph.hash(body.password)
        with closing(get_db()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            email = available_email(db, body.email)
            db.execute(add_user, (email, password_hash, body.first_name, body.last_name, body.phone_number))
            db.execute(add_rider if body.role == 'rider' else add_driver, (email,))
        return {'ok': True}


    @router.get('/profile')
    def profile(request: Request):
        email = signed_email(request)
        query = 'SELECT email_address AS email, first_name, last_name, phone_number FROM User WHERE email_address = ?'
        with closing(get_db()) as db:
            db.row_factory = sqlite3.Row
            row = db.execute(query, (email,)).fetchone()
            if row is None:
                raise HTTPException(401, 'Please sign in again.')
            return dict(row)


    @router.patch('/profile')
    def update_profile(request: Request, body: ProfileEdit):
        email = signed_email(request)
        edit_user = 'UPDATE User SET first_name=?, last_name=?, phone_number=? WHERE email_address=?'
        get_hash = 'SELECT password FROM User WHERE email_address=?'
        set_hash = 'UPDATE User SET password=? WHERE email_address=?'
        with closing(get_db()) as db, db:
            db.execute('BEGIN IMMEDIATE')
            row = db.execute(get_hash, (email,)).fetchone()
            if row is None:
                raise HTTPException(401, 'Please sign in again.')
            if body.new_password:
                stored = row[0]
                try:
                    ph.verify(stored, body.current_password)
                except (VerifyMismatchError, InvalidHashError):
                    raise HTTPException(400, 'Your current password is incorrect.')
                new_hash = ph.hash(body.new_password)
                db.execute(set_hash, (new_hash, email))
            db.execute(edit_user, (body.first_name, body.last_name, body.phone_number, email))
        if body.new_password:
            request.session['identity'] = session_identity(new_hash)
        request.session['first_name'] = body.first_name
        return {'first_name': body.first_name}

    @router.post('/staff/email-changes/approve')
    def approve_email_change(request: Request, body: EmailChange):
        if not request.session.get('email'):
            raise HTTPException(401, 'Sign in to approve a request.')
        if request.session.get('role') != 'support_staff':
            raise HTTPException(403, 'Support Staff access required.')

        old_email = str(body.current_email).strip().lower()
        staff_query = 'SELECT 1 FROM Support_Staff WHERE support_email_address = ?'
        account_query = 'SELECT email_address FROM User WHERE email_address = ? COLLATE NOCASE'
        rename = 'UPDATE User SET email_address = ? WHERE email_address = ?'
        try:
            with closing(get_db()) as db, db:
                db.execute('PRAGMA foreign_keys = ON')
                db.execute('BEGIN IMMEDIATE')
                staff_email = current_account(request, db)
                if not staff_email or not db.execute(staff_query, (staff_email,)).fetchone():
                    raise HTTPException(403, 'Support Staff access required.')
                if staff_email.lower() == old_email:
                    raise HTTPException(403, 'Another staff member must approve your own request.')
                row = db.execute(account_query, (old_email,)).fetchone()
                if not row:
                    raise HTTPException(404, 'No account has that current email address.')
                new_email = available_email(db, body.new_email)
                db.execute('PRAGMA defer_foreign_keys = ON')
                # Only identifiers declared in EMAIL_REFERENCES can enter this query.
                for table, column in EMAIL_REFERENCES:
                    move = f'UPDATE {table} SET {column} = ? WHERE {column} = ?'
                    db.execute(move, (new_email, row[0]))
                db.execute(rename, (new_email, row[0]))
        except sqlite3.IntegrityError:
            raise HTTPException(409, 'The linked records could not be updated. The email change was rolled back.')
        return {'old_email': old_email, 'new_email': new_email}

    return router
