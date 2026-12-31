variable "aws_region" {
  description = "AWS region for deploying infrastructure."
  type        = string
  default     = "ap-south-1"
}

variable "project_name" {
  description = "Project prefix used for resource naming and tags."
  type        = string
  default     = "cloud-native-devops"
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC."
  type        = string
  default     = "10.0.0.0/16"
}

variable "public_subnet_cidr" {
  description = "CIDR block for the public subnet."
  type        = string
  default     = "10.0.1.0/24"
}

variable "allowed_ssh_cidr" {
  description = "CIDR block allowed to access SSH (restrict to your own IP)."
  type        = string
  default     = "203.0.113.0/32"
}

variable "instance_type" {
  description = "EC2 instance type for the container host."
  type        = string
  default     = "t3.micro"
}
