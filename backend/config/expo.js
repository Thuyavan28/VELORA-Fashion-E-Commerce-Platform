const { Expo } = require('expo-server-sdk');
module.exports = { expo: new Expo({ accessToken: process.env.EXPO_ACCESS_TOKEN }), Expo };
