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

                    # Ensure pnpm is available
                    corepack enable
                    corepack prepare pnpm@latest --activate

                    # Install dependencies
                    pnpm install --frozen-lockfile

                    # Build application
                    pnpm run build

                    # Restart PM2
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
