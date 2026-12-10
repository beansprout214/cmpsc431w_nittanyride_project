# CMPSC431 NittanyRide Project

## Project Description/Context

NittanyRide is a ride-sharing platform aimed at providing accessible transportation to Penn State students, staff, and visitors. The platform was proposed by Bruce Wayne, an owner of a private investment fund looking to improve the flow of transportation within Penn State’s main campus and around downtown State College.

Mr. Wayne got the inspiration for NittanyRide from seeing the challenges posed by transportation for students who do not own a personal vehicle. The goal of the NittanyRide platform is to provide consistent and reliable transportation to riders at Penn State. In many college towns, riders often encounter problems obtaining transportation between classes and during evening hours when ride options are fewer. Alongside ride availability issues, college towns often experience issue with inconsistent pricing.

NittanyRide plans to bridge the gap between riders and drivers, allowing riders to request rides and safely and efficiently manage payments. Drivers on the platform will be able to post ride offerings and will be provided with a large rider base. In addition, for both riders and drivers, NittanyRide will provide an in-depth rating and review system, allowing both riders and drivers a comfortable experience when using the platform

To provide a test run for the platform, Mr. Wayne contacted the Computer Science and Engineering Department of Penn State University (PSU). Mr. Wayne selected Dr. Ray and the students in CMPSC 431w to design and build prototypes of the NittanyRide platform.

## Explanation of the directory structure and file organization.

`src/` contains the majority of the database-related files, such as `main.py` and `nittanyRide.db`.

`src/csv_files` contains all of the CSV files `main.py` runs in order to create and populate the schemas in the database.

`src/frontend` contains all of the `*.py` files related to the React/Vite frontend, including the pages actually served to the users.

`src/backend` contains all of the `*.py` files related to the FastAPI/SQLite backend, including some utility .py files such as `accounts.py` and `hash_passwords.py`

## Implemented features and functionalities.

- Accounts and sign-in: Users can sign register as either a rider or driver, sign in, edit their profile and password and sign out. Each role, rider, driver and support staff have their own dashboards with various other features.
- Ride search and booking: Riders can search available rides by vehicle make or model, a driver's name, category, or description. A user can filter by fare and browse categories and subcategories. Pickup-zone searches look for matches in the description.
- Ride details and Booking: Riders can view a driver's rating, rider reviews, fare per seat and the number of available seats. The rider can choose a seat count, view the total for the ride and confirm a booking with demo cards.
- Booking: the system will check that enough seats remain, records the actual booking, updates seat availability and credits the driver's balance. A rider can check their bookings in the My rides section.
- Driver Tools: drivers can register their vehicle, publish ride offerings, delete/edit offerings view accepeted bookings and mark trips as completed.
- Ratings and Reviews: riders can rate and review completed trips. Reviews appear in the ride details and ratings contribute to the driver's average.
- Email-change approval: User can send an "email" to support staff noting they want their email to be changed to a new email. Support Staff's page allows them to input the old email and replace it with a new one.

## Project Tech Stack

- Web Framework - FastAPI
- Programming Language - Python
- Development Tool - VSCode
- Database Management System - SQLite

## Project Setup

1.  Inside of VSCode, clone this repository
2.  Download and install the package manager uv (https://docs.astral.sh/uv/getting-started/installation/#homebrew)
3.  Install project dependencies by running `uv sync`
4.  Install frontend dependencies by running `npm install` from inside of frontend/
5.  Create an environment variable file in the project root (.env) and add a single entry, `SESSION_SECRET=key`

## Database Population

6.  Run `main.py` to reset and then create and populate the schemas in the database
7.  Run `backend/hash_passwords.py` to hash the passwords in nittanyRide.db

## Execution

8.  To run the backend, open a terminal inside of the project root and run the command `uv run uvicorn backend.app:app --reload`
9.  To run the frontend, open a terminal inside of frontend/ and run the command `npm run dev`
