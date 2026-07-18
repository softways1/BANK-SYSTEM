const accountModel = require('../models/account.model')

async function createAccountController(req, res) {
    const userId = req.user._id

    const account = await accountModel.create({
        user: userId,
    })

    res.status(201).json({
        account
    })
}

async function getUserAccountController(req, res) {
    const userId = req.user._id

    const accounts = await accountModel.find({
        user: req.user._id
    })

    res.status(200).json({
        accounts
    })
}

async function getAccountBalanceController(req, res) {
    const accountId = req.params.accountId

    const account = await accountModel.findOne({
        _id: accountId,
        user: req.user._id
    })

    if (!account) {
        return res.status(404).json({
            message: 'Account not found',
            status: 'Failed'
        })
    }

    const balance = await account.getBalance()

    res.status(200).json({
        accountId: account._id,
        balance
    })
}

module.exports = { createAccountController, getUserAccountController, getAccountBalanceController }
