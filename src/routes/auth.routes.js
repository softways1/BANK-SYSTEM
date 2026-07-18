const express = require('express')
const authController = require('../controllers/auth.controllers')

const authRouter = express.Router()

/**
 * @POST api/auth/register
 */
authRouter.post('/register', authController.userRegisterController)

/**
 * @POST api/auth/login
 */
authRouter.post('/login', authController.userLoginController)

/**
 * @get api/auth/logout
 */
authRouter.get('/logout', authController.userLogoutController)

module.exports = authRouter