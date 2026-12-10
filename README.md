# CMPSC431 NittanyRide Project

## Project Description/Context

## Explanation of the directory structure and file organization.

`src/` contains the majority of the database-related files, such as `main.py` and `nittanyRide.db`.

`src/csv_files` contains all of the CSV files `main.py` runs in order to create and populate the schemas in the database.

`src/frontend` contains all of the `*.py` files related to the React/Vite frontend, including the pages actually served to the users.

`src/backend` contains all of the `*.py` files related to the FastAPI/SQLite backend, including some utility .py files such as `accounts.py` and `hash_passwords.py`

## Implemented features and functionalities.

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

8.  To run the backend, open a terminal inside of backend/ and run the command `uv run uvicorn backend.app:app --reload`
9.  To run the frontend, open a terminal inside of frontend/ and run the command `npm run dev`
