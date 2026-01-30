pipeline {
    agent any

    environment {
        APP_DIR = '/opt/bundu-family'
        PM2_APP_NAME = 'bundu-portfolio'
    }

    stages {
        stage('Pull & Deploy') {
            steps {
                echo 'Pulling latest code and deploying...'
                sh '''
                    cd ${APP_DIR}

                    # Pull latest code from GitHub
                    git fetch origin main
                    git reset --hard origin/main

                    # Clean old builds and dependencies
                    echo "🧹 Cleaning old builds..."
                    rm -rf .next node_modules .turbo

                    # Install dependencies using npx pnpm (clean install)
                    echo "📦 Installing dependencies..."
                    npx pnpm@latest install

                    # Build application (clean build)
                    echo "🔨 Building application..."
                    npx pnpm@latest run build

                    # Restart PM2
                    echo "🔄 Restarting PM2..."
                    pm2 restart ${PM2_APP_NAME} || pm2 start deployment/ecosystem.config.js
                    pm2 save

                    # Wait for app to start
                    sleep 5

                    # Health check
                    pm2 describe ${PM2_APP_NAME} | grep "status" | grep "online" || exit 1
                    echo "✅ Deployment completed successfully!"
                    pm2 status
                '''
            }
        }
    }

    post {
        failure {
            echo '❌ Deployment failed!'
        }
    }
}
