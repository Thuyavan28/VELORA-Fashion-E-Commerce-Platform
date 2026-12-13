const request = require('supertest');
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/database');
const { createVercelServer } = require('../app');

afterEach(() => { jest.restoreAllMocks(); });

test('a failed cold start can retry and concurrent callers reuse one pool', async () => {
  const connect = jest.spyOn(mongoose, 'connect').mockRejectedValueOnce(new Error('offline')).mockResolvedValue(mongoose);
  jest.spyOn(mongoose, 'disconnect').mockResolvedValue();
  const command = jest.fn().mockResolvedValue({ setName: 'qa' });
  const old = mongoose.connection.db;
  mongoose.connection.db = { admin: () => ({ command }) };
  try {
    await expect(connectDatabase('test')).rejects.toThrow('offline');
    const pools = await Promise.all(Array.from({ length: 10 }, () => connectDatabase('test')));
    expect(new Set(pools).size).toBe(1);
    expect(connect).toHaveBeenCalledTimes(2);
    expect(command).toHaveBeenCalledTimes(1);
  } finally { mongoose.connection.db = old; }
});

test('Vercel entry serves Express and protects private routes', async () => {
  jest.spyOn(require('../config/database'), 'connectDatabase').mockResolvedValue();
  process.env.JWT_SECRET = 'a'.repeat(32);
  process.env.JWT_REFRESH_SECRET = 'b'.repeat(32);
  const server = createVercelServer();
  await request(server).get('/').expect(200).expect({ service: 'VELORA API', health: '/health' });
  await request(server).get('/api/v1/bag').expect(401);
  await request(server).get('/missing').expect(404);
});
