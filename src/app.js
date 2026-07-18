const express = require('express')
const authRouter = require('./routes/auth.routes')
const cookieParse = require('cookie-parser')
const accountRouter = require('./routes/account.routes')
const transactionRouter = require('./routes/transaction.route')

const app = express()

app.use(express.json())
app.use(cookieParse())

app.use('/api/auth', authRouter)
app.use('/api/account', accountRouter)
app.use('/api/transaction', transactionRouter)

module.exports = app