import { logBootstrapInfo } from '@common/utils/bootstrap.util'
import { ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { json } from 'express'
import { AppModule } from './app.module'

async function bootstrap() {
    const app = await NestFactory.create(AppModule)

    app.enableCors({
        origin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
        credentials: true,
    })

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            transform: true,
        }),
    )

    // Configure body parser for batched GraphQL requests
    app.use(json({ limit: '20mb' }))

    const port = parseInt(process.env.PORT ?? '3001', 10)
    await app.listen(port)

    logBootstrapInfo(port)
}

void bootstrap()
