output "vpc_id" {
  description = "ID of the created VPC."
  value       = aws_vpc.main.id
}

output "ecr_repository_url" {
  description = "ECR repository URI for container images."
  value       = aws_ecr_repository.app.repository_url
}

output "app_host_public_ip" {
  description = "Public IP of the provisioned EC2 host."
  value       = aws_instance.app_host.public_ip
}
