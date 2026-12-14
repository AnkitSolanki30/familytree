import { Controller, Get } from '@nestjs/common';
import mongoose from 'mongoose';
import messages from './shared/utils/messages';

@Controller('health')
export class HealthController {
  //desc Service and database status (used by load balancers and the web app)
  //route GET /health
  //access Public
  @Get()
  getHealth() {
    const db = mongoose.connection.readyState === 1 ? 'up' : 'down';
    return { msg: messages.health.ok, data: { status: 'ok', db, time: new Date().toISOString() } };
  }
}
