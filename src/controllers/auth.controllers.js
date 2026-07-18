const userModel = require('../models/user.models')
const jwt = require('jsonwebtoken')
const bcrypt = require('bcrypt')
const emailService = require('../services/email.service')
const redisPromise = require('../config/redis')
/**
 * user register controller
 * @POST /api/auth/register
 */
async function userRegisterController(req, res) {
    const {email, password, name} = req.body

    const isExists = await userModel.findOne({
        email
    })

    if(isExists) {
        return res.status(401).json({
            message : 'Email is already used',
            status : 'Failed'
        })
    }    

    const user = await userModel.create({
        email, 
        name, 
        password
    })

    const token = jwt.sign({userId: user._id}, process.env.JWT_SECRET, {'expiresIn' : '1d'})

    res.cookie('token', token, {
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000
    })

    res.status(201).json({
        user: {
            _id: user._id,
            email: user.email,
            name: user.name
        }, 
        token
    })

    await emailService.sendRegisterEmail(user.email, user.name)
}

/**
 * user Login controller
 * @POST /api/auth/register
 */
async function userLoginController(req, res) {
    const {email, password} = req.body
    
    const user = await userModel.findOne({
        email
    }).select('+password')

    if(!user) {
        res.status(401).json({
            message : 'No user found with this email id'
        })
    }


    if (!password || !user.password) {
        return res.status(400).json({
            message: 'Password or hash missing'
        });
    }

    const isValidPassword = await bcrypt.compare(password, user.password)

    if(!isValidPassword) {
        res.status(401).json({
            message : 'Invalid password entered'
        })
    }

    const token = jwt.sign({userId: user._id}, process.env.JWT_SECRET, {'expiresIn' : '1d'})

    res.cookie('token', token, {
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000
    })

    res.status(201).json({
        message: 'Login sucessfull',
        user: {
            _id: user._id,
            email: user.email,
            name: user.name
        }, 
        token
    })
}

async function userLogoutController(req, res) {
    const token = req.cookies.token

    if(!token) {
        return res.status(401).json({
            message : 'No user loggedIn / No valid token found'
        })
    }

    jwt.verify(token, process.env.JWT_SECRET, async (err, user) => {
        if(err) {
            return res.json({
                message : 'Token verification failed'
            })
        }
        
        const redis = await redisPromise
        await redis.set(token, "1")

        res.clearCookie('token')

        return res.status(201).json({
            message : 'user successfully logged out',
        })

    })

}


module.exports = {userRegisterController, userLoginController, userLogoutController}