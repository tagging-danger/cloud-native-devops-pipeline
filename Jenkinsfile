pipeline {
    agent any

    environment {
        IMAGE_NAME = "cloud-native-devops-pipeline"
        IMAGE_TAG  = "${env.BUILD_NUMBER}"
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Lint & Test') {
            steps {
                sh 'node --version'
                sh 'npm run lint'
                sh 'npm test'
            }
        }

        stage('Docker Build') {
            steps {
                sh "docker build -t ${IMAGE_NAME}:${IMAGE_TAG} ."
            }
        }

        stage('Trivy Security Scan') {
            steps {
                sh "trivy image --severity HIGH,CRITICAL --exit-code 0 ${IMAGE_NAME}:${IMAGE_TAG}"
            }
        }

        stage('Docker Compose Smoke Test') {
            steps {
                sh "docker run -d --name ci-task-api-${BUILD_NUMBER} -p 3001:3000 ${IMAGE_NAME}:${IMAGE_TAG}"
                sh 'sleep 3 && curl -fsS http://127.0.0.1:3001/healthz'
            }
        }
    }

    post {
        always {
            sh "docker rm -f ci-task-api-${BUILD_NUMBER} || true"
            sh "docker rmi ${IMAGE_NAME}:${IMAGE_TAG} || true"
        }
    }
}
