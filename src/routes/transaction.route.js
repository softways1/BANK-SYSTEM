const { Router } = require('express')
const {createTransactionController, createInitialFundsTransactionController} = require('../controllers/transaction.controller')
const {authUserMiddleWare, systemUserAuthMiddleWare} = require('../middlewares/auth.middleware')
const transactionRouter = Router()

/**
 * @POST api/transaction
 * create a new transaction
 */
transactionRouter.post('/', authUserMiddleWare, createTransactionController)

/**
 * @POST api/transaction/system/initial-funds
 * create a new transaction for initial funds from system user to a user account
 */
transactionRouter.post('/system/initial-funds', systemUserAuthMiddleWare, createInitialFundsTransactionController)

module.exports = transactionRouter