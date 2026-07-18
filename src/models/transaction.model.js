const mongoose = require('mongoose')

const transactionSchema = new mongoose.Schema({
    fromAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'account',
        required: [true, 'Transaction must be associated with from account'],
        index: true
    },
    toAccount: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'account',
        required: [true, 'Transaction must be associated with to account'],
        index: true
    },
    status: {
        type: String,
        enum: ['PENDING', 'COMPLETED', 'FAILED', 'REVERSED' ],
        message: 'Status can be either PENDING, COMPLETED, FAILED or REVERSED',
        default: 'PENDING'
    },
    amount: {
        type: Number,
        required: [true, 'Amount is required for transaction'],
        min: [0, 'Amount cannot be negative']
    },
    idempotencyKey: {
        type: String,
        required: [true, 'Idempotency key is required for transaction'],
        unique: [true, 'Idempotency key must be unique'],
        index: true
    }
}, {
    timestamps: true
})

const transactionModel = mongoose.model('transaction', transactionSchema)

module.exports = transactionModel