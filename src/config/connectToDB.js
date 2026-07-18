const mongoose = require('mongoose')

function connectToDB() {
    mongoose.connect(process.env.MONGO_URI)
        .then(() => {
            console.log('Connected to DB Successfully')
        })
        .catch((err) => {
            console.log('Failed to Connect DB')
            process.exit(1)
        })
}

module.exports = connectToDB