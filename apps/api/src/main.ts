import './config/load-env.js';
import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module.js';
import { buildOpenApi, configureApp } from './app.setup.js';
import { loadConfig } from './config/config.js';

const config = loadConfig();
const app = configureApp(await NestFactory.create(AppModule.register(config)), config);
SwaggerModule.setup('api/docs', app, buildOpenApi(app), {
  jsonDocumentUrl: 'api/docs/openapi.json',
});
await app.listen(config.port);
Logger.log(`Draftpace API listening on http://localhost:${config.port}/api`, 'Bootstrap');
