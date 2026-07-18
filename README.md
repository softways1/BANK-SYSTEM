# Backend-Ledger (Double-Entry Banking Ledger System)

Welcome to **Backend-Ledger**, a robust, highly reliable backend system implementing a **double-entry ledger** for secure financial transactions. The system is designed to prevent race conditions, guarantee data consistency, maintain immutability of transaction histories, and protect against duplicate actions.

---

## 🏗️ System Architecture

This project is built using a layered **Controller-Service-Model (MVC/Service)** architecture in Node.js, Express, MongoDB (Mongoose), and Upstash Redis.

### Architectural Flow of a Transaction

```mermaid
sequenceDiagram
    autonumber
    actor User as Client
    participant API as Transaction Controller
    participant Redis as Redis Cache
    participant DB as MongoDB (Transaction & Ledger)
    participant Email as Email Service

    User->>API: POST /api/transaction (from, to, amount, idempotencyKey)
    critical Check Idempotency & Account Active
        API->>DB: Query transaction by idempotencyKey
        Note over API,DB: If COMPLETED, return success. If PENDING, return processing.
        API->>DB: Query sender & receiver account statuses (must be ACTIVE)
    end
    API->>DB: Get sender balance via Ledger aggregation
    alt Balance < Amount
        API-->>User: Return 400 Insufficient Balance
    else Sufficient Balance
        API->>DB: startSession() & startTransaction()
        Note over API,DB: Start ACID Transaction Session
        API->>DB: Create Transaction record (status: PENDING)
        API->>DB: Create DEBIT entry in Ledger (sender)
        Note over API,DB: Delay 1s to simulate processing
        API->>DB: Create CREDIT entry in Ledger (receiver)
        API->>DB: Update Transaction status to COMPLETED
        API->>DB: commitTransaction() & endSession()
        Note over API,DB: Session committed atomically!
        API->>Email: sendTransactionSuccessEmail()
        API-->>User: Return 200 Transaction Completed
    end
```

### Key Architectural Pillars

1. **Double-Entry Ledger Design**: 
   Balances are not stored as simple numbers on the account documents. Instead, the balance is a derived value calculated dynamically using a MongoDB aggregation pipeline over a history of credit and debit ledger entries. This avoids out-of-sync balances and ensures full auditability.
2. **Immutability**:
   Ledger entries are strictly append-only. Mongoose middlewares block any `findOneAndUpdate`, `updateOne`, `deleteOne`, or delete queries on the Ledger schema, throwing runtime errors if any modification is attempted.
3. **Atomicity and Consistency (ACID)**:
   Mongoose/MongoDB sessions (`startTransaction()`) guarantee that both debit and credit entries are written, and the transaction status updated, in a single atomic operation. If any step fails, the transaction is completely rolled back (`abortTransaction()`).
4. **Idempotency Protection**:
   Every transaction requires a unique `idempotencyKey` from the client. The server inspects this key before executing to prevent double-spending or duplicate transfers due to network retries.
5. **Token Blacklisting**:
   Upon logout, JWT authorization tokens are registered in an **Upstash Redis** database with a TTL. The authentication middleware checks incoming tokens against this blacklist.

---

## 📂 Project Directory Structure

```text
Backend-Ledger/
├── server.js                   # Application entry point, starts Express server
├── package.json                # Project dependencies and script runner configurations
├── .gitignore                  # Git untracked files specification
└── src/
    ├── app.js                  # Configures Express middleware, cookie parser, and routes
    ├── config/
    │   ├── connectToDB.js      # MongoDB connection setup via Mongoose
    │   └── redis.js            # Upstash Redis client instance configuration
    ├── controllers/
    │   ├── account.controller.js     # Manages creation & retrieval of user bank accounts
    │   ├── auth.controllers.js       # Handles register, login, and logout routines
    │   └── transaction.controller.js  # Implements the transaction and initial funds engine
    ├── middlewares/
    │   └── auth.middleware.js        # Validates JWT tokens and checks Redis blacklists
    ├── models/
    │   ├── account.model.js          # Account schema with dynamic balance aggregation method
    │   ├── ledger.model.js           # Append-only immutable credit/debit records
    │   ├── transaction.model.js      # Logs transaction state and idempotency keys
    │   └── user.models.js            # Customer schema with password hashing
    ├── routes/
    │   ├── account.routes.js         # Routes for accounts
    │   ├── auth.routes.js            # Routes for authentication
    │   └── transaction.route.js      # Routes for transactions
    └── services/
        └── email.service.js          # Handles SMTP nodemailer routines (OAuth2 Gmail)
```

---

## 🗄️ Database Schemas (Mongoose Models)

### 1. User Model (`user`)
Stores user profiles and login credentials.
- `email`: Unique string. Validated using regular expressions.
- `name`: Required string.
- `password`: Hashed using `bcrypt` (excluded from default queries).
- `systemUser`: Boolean flag (default `false`). Restricts access to administrative endpoints.

### 2. Account Model (`account`)
Represents a bank account owned by a user.
- `user`: Reference to `user._id` (Indexed).
- `status`: String enum (`ACTIVE`, `FROZEN`, `CLOSED`). Default is `ACTIVE`.
- `currency`: String. Default is `INR`.
- **Instance Methods**:
  - `getBalance()`: Runs a MongoDB `$match` and `$group` pipeline on the `ledger` collection to sum all credits and subtract debits. Returns a precise numeric balance.

### 3. Ledger Model (`ledger`)
The append-only ledger tracking all credit/debit events.
- `account`: Reference to `account._id` (Indexed, Immutable).
- `transaction`: Reference to `transaction._id` (Indexed, Immutable).
- `amount`: Positive number.
- `type`: Enum (`CREDIT`, `DEBIT`).
- **Safety Middlewares**:
  Pre-save hooks abort `findOneAndUpdate`, `updateOne`, `deleteOne`, `deleteMany`, `findOneAndDelete`, `updateMany`, and `findOneAndReplace` operations.

### 4. Transaction Model (`transaction`)
Tracks overall transaction metadata.
- `fromAccount`: Reference to sender `account._id`.
- `toAccount`: Reference to recipient `account._id`.
- `amount`: Number.
- `status`: Enum (`PENDING`, `COMPLETED`, `FAILED`, `REVERSED`). Default `PENDING`.
- `idempotencyKey`: Unique string provided by client.

---

## 🔌 API Reference

### 🔐 Authentication (`/api/auth`)

#### 1. Register User
* **URL**: `/api/auth/register`
* **Method**: `POST`
* **Request Body**:
  ```json
  {
    "name": "John Doe",
    "email": "john.doe@example.com",
    "password": "securepassword123"
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "user": {
      "_id": "60d0fe4f5311236168a109ca",
      "email": "john.doe@example.com",
      "name": "John Doe"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
  ```

#### 2. User Login
* **URL**: `/api/auth/login`
* **Method**: `POST`
* **Request Body**:
  ```json
  {
    "email": "john.doe@example.com",
    "password": "securepassword123"
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "message": "Login successful",
    "user": {
      "_id": "60d0fe4f5311236168a109ca",
      "email": "john.doe@example.com",
      "name": "John Doe"
    },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
  ```

#### 3. User Logout
* **URL**: `/api/auth/logout`
* **Method**: `GET`
* **Headers**: Requires `token` Cookie.
* **Response (201 Created)**: Blacklists the token in Upstash Redis and clears cookies.
  ```json
  {
    "message": "user successfully logged out"
  }
  ```

---

### 💳 Accounts (`/api/account`)
All endpoints below require a valid `token` cookie.

#### 1. Create Bank Account
* **URL**: `/api/account`
* **Method**: `POST`
* **Response (201 Created)**:
  ```json
  {
    "account": {
      "user": "60d0fe4f5311236168a109ca",
      "status": "ACTIVE",
      "currency": "INR",
      "_id": "60d0ff4f5311236168a109cb",
      "createdAt": "2026-07-18T22:36:00.000Z",
      "updatedAt": "2026-07-18T22:36:00.000Z"
    }
  }
  ```

#### 2. Get User Accounts
* **URL**: `/api/account`
* **Method**: `GET`
* **Response (200 OK)**:
  ```json
  {
    "accounts": [
      {
        "_id": "60d0ff4f5311236168a109cb",
        "user": "60d0fe4f5311236168a109ca",
        "status": "ACTIVE",
        "currency": "INR"
      }
    ]
  }
  ```

#### 3. Get Account Balance
* **URL**: `/api/account/balance/:accountId`
* **Method**: `GET`
* **Response (200 OK)**:
  ```json
  {
    "accountId": "60d0ff4f5311236168a109cb",
    "balance": 5000
  }
  ```

---

### 💸 Transactions (`/api/transaction`)
Requires a valid `token` cookie.

#### 1. Create Transaction (Transfer Funds)
* **URL**: `/api/transaction`
* **Method**: `POST`
* **Request Body**:
  ```json
  {
    "fromAccount": "60d0ff4f5311236168a109cb",
    "toAccount": "60d0ff8f5311236168a109cc",
    "amount": 200,
    "idempotencyKey": "tx-unique-id-998877"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "message": "Transaction completed successfully",
    "status": "Success",
    "transaction": {
      "_id": "60d1000f5311236168a109cd",
      "fromAccount": "60d0ff4f5311236168a109cb",
      "toAccount": "60d0ff8f5311236168a109cc",
      "amount": 200,
      "idempotencyKey": "tx-unique-id-998877",
      "status": "COMPLETED",
      "createdAt": "2026-07-18T22:38:00.000Z",
      "updatedAt": "2026-07-18T22:38:01.000Z"
    }
  }
  ```

#### 2. Load Initial Funds (System Administrative Account)
* **URL**: `/api/transaction/system/initial-funds`
* **Method**: `POST`
* **Headers**: Requires `token` Cookie of a user where `systemUser: true`.
* **Request Body**:
  ```json
  {
    "toAccount": "60d0ff4f5311236168a109cb",
    "amount": 10000,
    "idempotencyKey": "initial-fund-10000"
  }
  ```
* **Response (200 OK)**:
  ```json
  {
    "message": "Initial funds transaction completed successfully",
    "status": "Success",
    "transaction": { ... }
  }
  ```

---

## 🛠️ Local Installation & Setup

1. **Clone the repository**:
   ```bash
   git clone https://github.com/softways1/BANK-SYSTEM.git
   cd BANK-SYSTEM
   ```

2. **Install all dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env` file in the root directory and define the following variables:
   ```env
   # Database connection
   MONGO_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/backend-ledger

   # Upstash Redis cache config for token blacklisting
   REDIS_URL=https://your-redis-instance-name.upstash.io
   REDIS_TOKEN=your_upstash_redis_token

   # JWT secret
   JWT_SECRET=your_jwt_signing_secret

   # Nodemailer configurations (OAuth2 via Gmail)
   EMAIL_USER=your_gmail_username@gmail.com
   CLIENT_ID=your_google_oauth_client_id
   CLIENT_SECRET=your_google_oauth_client_secret
   REFRESH_TOKEN=your_google_oauth_refresh_token
   ```

4. **Launch the server**:
   For development (reloads automatically using `nodemon`):
   ```bash
   npm start
   ```
   The application runs locally on [http://localhost:3000](http://localhost:3000).
