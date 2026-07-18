const jwt = require('jsonwebtoken')
const userModel = require('../models/user.models')
const redisPromise = require('../config/redis')

async function authUserMiddleWare(req, res, next) {
    const token = req.cookies.token

    if(!token) {
        return res.status(401).json({
            message : 'Unauthorized access'
        })
    }

    const redis = await redisPromise
    const isTokenBlackListed = await redis.exists(token)

    if(isTokenBlackListed) {
        return res.status(401).json({
            message : 'Blacklisted Token request, Invalid User'
        })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        const user = await userModel.findById(decoded.userId)
        req.user = user
        next()
    } catch (error) {
        return res.status(401).json({
            message : 'Invalid token'
        })
    }
}


async function systemUserAuthMiddleWare(req, res, next) {
    const token = req.cookies.token

    if(!token) {
        return res.status(401).json({
            message : 'Unauthorized access'
        })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        const user = await userModel.findById(decoded.userId).select('+systemUser')
        if(!user.systemUser) {
            return res.status(403).json({   
                message : 'Access denied. Only system users can perform this action.'
            })
        }
        req.user = user
        next()
    } catch (error) {
        return res.status(401).json({
            message : 'Invalid token'
        })
    }
}


module.exports = {authUserMiddleWare, systemUserAuthMiddleWare}