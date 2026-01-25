pipeline {
    agent any

    tools {
        nodejs 'Node 20'  // Must match the NodeJS installation name in Jenkins
    }

    environment {
        APP_DIR = '/opt/bundu-family'
        NODE_ENV = 'production'
        PM2_APP_NAME = 'bundu-portfolio'
    }

    stages {
        stage('Checkout') {
            steps {
                echo 'Checking out code from GitHub...'
                checkout scm
            }
        }

        stage('Install Dependencies') {
            steps {
                echo 'Installing Node.js dependencies...'
                sh 'npm ci --production=false'
            }
        }

        stage('Build') {
            steps {
                echo 'Building Next.js application...'
                sh 'npm run build'
            }
        }

        stage('Deploy') {
            steps {
                echo 'Deploying to production...'
                script {
                    // Copy built files to app directory
                    sh '''
                        # Backup current deployment
                        if [ -d "${APP_DIR}/.next" ]; then
                            mv ${APP_DIR} ${APP_DIR}.backup.$(date +%Y%m%d-%H%M%S) || true
                        fi

                        # Create app directory if it doesn't exist
                        mkdir -p ${APP_DIR}

                        # Copy files
                        cp -r .next ${APP_DIR}/
                        cp -r app ${APP_DIR}/
                        cp -r components ${APP_DIR}/
                        cp -r lib ${APP_DIR}/
                        cp -r public ${APP_DIR}/
                        cp -r data ${APP_DIR}/
                        cp -r scripts ${APP_DIR}/
                        cp -r deployment ${APP_DIR}/
                        cp package*.json ${APP_DIR}/
                        cp next.config.ts ${APP_DIR}/
                        cp tsconfig.json ${APP_DIR}/
                        cp .env.production ${APP_DIR}/

                        # Install production dependencies
                        cd ${APP_DIR}
                        npm ci --production
                    '''
                }
            }
        }

        stage('Restart') {
            steps {
                echo 'Restarting PM2 application...'
                sh '''
                    pm2 restart ${PM2_APP_NAME} || pm2 start ${APP_DIR}/deployment/ecosystem.config.js
                    pm2 save
                '''
            }
        }

        stage('Health Check') {
            steps {
                echo 'Performing health check...'
                script {
                    // Wait for app to start
                    sh 'sleep 5'

                    // Check if app is running
                    sh '''
                        pm2 describe ${PM2_APP_NAME} | grep "status" | grep "online" || exit 1
                        echo "✅ Application is running successfully"
                    '''
                }
            }
        }
    }

    post {
        success {
            echo '✅ Deployment completed successfully!'
            sh 'pm2 status'
        }
        failure {
            echo '❌ Deployment failed!'
            script {
                // Rollback on failure
                sh '''
                    BACKUP=$(ls -td ${APP_DIR}.backup.* 2>/dev/null | head -1)
                    if [ -n "$BACKUP" ]; then
                        echo "Rolling back to: $BACKUP"
                        rm -rf ${APP_DIR}
                        mv $BACKUP ${APP_DIR}
                        pm2 restart ${PM2_APP_NAME}
                    fi
                '''
            }
        }
        cleanup {
            echo 'Cleaning up old backups...'
            sh '''
                # Keep only last 3 backups
                ls -td ${APP_DIR}.backup.* 2>/dev/null | tail -n +4 | xargs rm -rf
            '''
        }
    }
}
