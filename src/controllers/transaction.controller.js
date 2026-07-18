const accountModel = require('../models/account.model')
const transactionModel = require('../models/transaction.model')
const mongoose = require('mongoose')
const ledgerModel = require('../models/ledger.model')
const {sendTransactionSuccessEmail, sendTransactionFailEmail} = require('../services/email.service')
/**
 * 
 * *****FLOW*********
 * 
 * 1. Check if the request body has all the required fields
 * 2. validate idempotency key to avoid duplicate transactions
 * 3. check account status of both sender and receiver account
 * 4. Derive sender balance from ledger aggregation and check if the sender has sufficient balance to make the transaction
 * 5. CREATE a new transaction with status PENDING
 * 6. CREATE DEBIT entry in ledger for sender account
 * 7. CREATE CREDIT entry in ledger for receiver account
 * 8. UPDATE transaction status to COMPLETED
 * 9. COMMIT MONGODB SESSION
 * 10. SEND EMAIL NOTIFICATON
 */
async function createTransactionController(req, res) {
    const {fromAccount, toAccount, amount, idempotencyKey} = req.body
    
    if(!fromAccount || !toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            message : 'All fields are required',
            status : 'Failed'
        })
    }

    const fromUserAccountData = await accountModel.findOne({
        _id: fromAccount,
    })

    const toUserAccountData = await accountModel.findOne({
        _id: toAccount,
    })

    if(!fromUserAccountData || !toUserAccountData) {
        return res.status(404).json({
            message : 'Account not found',
            status : 'Failed'
        })
    }

    /**
     * valid idempotency key is required to avoid duplicate transactions
     * if the same idempotency key is used for a transaction, it will return the same response
     * if the idempotency key is not used, it will create a new transaction
     */
    const existingTransaction = await transactionModel.findOne({
        idempotencyKey
    })

    if(existingTransaction) {
        if(existingTransaction.status === 'COMPLETED') {
            return res.status(200).json({
                message : 'Transaction already completed',
                status : 'Success',
                transaction : existingTransaction
            })
        }
        if(existingTransaction.status === 'PENDING') {
            return res.status(200).json({
                message : 'Transaction is still processing',
            })
        }

        if(existingTransaction.status === 'FAILED') {
            return res.status(200).json({
                message : 'Transaction failed! Please try again',
                status : 'Failed',
                transaction : existingTransaction
            })
        }

        if(existingTransaction.status === 'REVERSED') {
            return res.status(200).json({
                message : 'Transaction has been reversed, please try again',
                status : 'Failed',
                transaction : existingTransaction
            })
        }

        if(fromUserAccountData.status !== 'ACTIVE' || toUserAccountData.status !== 'ACTIVE') {
            return res.status(400).json({
                message : 'One of the account Source or Destination is not active',
                status : 'Failed'
            })
        }  
    }

    /**
     * Derive sender balance from ledger aggregation and check if the sender has sufficient balance to make the transaction
     */

    const senderBalance = await fromUserAccountData.getBalance()

    if(senderBalance < amount) {
        return res.status(400).json({
            message : 'Insufficient balance in sender account',
            status : 'Failed'
        })
    }   

    /**
     * create a new transaction with status PENDING
     */

    const session = await mongoose.startSession()
    session.startTransaction()

    try {
        const [transaction] = await transactionModel.create([{
            fromAccount,
            toAccount,
            amount,
            idempotencyKey,
            status: 'PENDING'
        }], {session})

        await ledgerModel.create([{
            account: fromAccount,
            type: 'DEBIT',
            amount,
            transaction: transaction._id
        }], {session})

        await (() => {
            return new Promise((resolve) => {
                setTimeout(() => {
                    resolve()
                }, 1000)
            })
        })()

        await ledgerModel.create([{
            account: toAccount,
            type: 'CREDIT',
            amount,
            transaction: transaction._id
        }], {session})

        await transactionModel.findOneAndUpdate({
            _id: transaction._id
        }, {
            status: 'COMPLETED'
        }, {session})

        transaction.status = 'COMPLETED'
        await transaction.save({session})

        await session.commitTransaction()
        await session.endSession()

        await sendTransactionSuccessEmail(req.user.email, req.user.name, amount, toAccount)

        return res.status(200).json({
            message : 'Transaction completed successfully',
            status : 'Success',
            transaction : transaction
        })
    } catch(error) {
        await session.abortTransaction()
        await session.endSession()
        await sendTransactionFailEmail(req.user.email, req.user.name, amount, toAccount)
        return res.status(401).json({
            message : 'Transaction is pending pls retry after some time',
            status : 'failed',
        })
    }
}

async function createInitialFundsTransactionController(req, res) {
    const {toAccount, amount, idempotencyKey} = req.body    

    if(!toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({
            message : 'All fields are required',
            status : 'Failed'
        })
    }   

    const toUserAccount= await accountModel.findOne({
        _id: toAccount,
    })  

    if(!toUserAccount) {
        return res.status(404).json({
            message : 'Account not found',
            status : 'Failed'
        })
    }   

    const fromUserAccount = await accountModel.findOne({
        user: req.user._id
    })

    if(!fromUserAccount) {
        return res.status(404).json({
            message : 'System user account not found',
            status : 'Failed'
        })
    }

    const session = await mongoose.startSession()
    session.startTransaction()

    try {
        const [transaction] = await transactionModel.create([{
            fromAccount: fromUserAccount._id,
            toAccount: toUserAccount._id,
            amount,
            idempotencyKey,
            status: 'PENDING'
        }], {session})  

        await ledgerModel.create([{
            account: fromUserAccount._id,
            type: 'DEBIT',
            amount,
            transaction: transaction._id
        }], {session})  

        await ledgerModel.create([{
            account: toUserAccount._id,
            type: 'CREDIT',
            amount,
            transaction: transaction._id
        }], {session})  

        transaction.status = 'COMPLETED'
        await transaction.save({session})

        await session.commitTransaction()
        await session.endSession()

        return res.status(200).json({
            message : 'Initial funds transaction completed successfully',
            status : 'Success',
            transaction : transaction
        })
    } catch (error) {
        await session.abortTransaction()
        await session.endSession()
        return res.status(500).json({
            message : 'Initial funds transaction failed',
            status : 'Failed',
            error: error.message
        })
    }
}

module.exports = {createTransactionController, createInitialFundsTransactionController}
