const express = require('express')
const authMiddleware = require('../middlewares/auth.middleware')
const accountController = require('../controllers/account.controller')

const accountRouter = express.Router()
/**
 * @POST api/account
 * create a new account for the user
 */
accountRouter.post('/', authMiddleware.authUserMiddleWare, accountController.createAccountController)
 
/**
 * @GET api/account
 * get all accounts for the user
 */
accountRouter.get('/', authMiddleware.authUserMiddleWare, accountController.getUserAccountController)

/**
 * @GET api/account/balance/:accountId
 * get balance for the user account
 */
accountRouter.get('/balance/:accountId', authMiddleware.authUserMiddleWare, accountController.getAccountBalanceController)

module.exports = accountRouter