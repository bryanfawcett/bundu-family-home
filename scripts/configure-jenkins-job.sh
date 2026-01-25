#!/bin/bash
##############################################################################
# Configure Jenkins Job via API
# This creates the Jenkins job that polls GitHub and deploys automatically
##############################################################################

set -e

JENKINS_URL="http://localhost:8080"
JOB_NAME="bundu-family-deploy"
GITHUB_REPO="https://github.com/bryanfawcett/bundu-family.git"

echo "=================================="
echo "Configuring Jenkins Job"
echo "=================================="

# Check if Jenkins is running
if ! curl -s "$JENKINS_URL" > /dev/null; then
    echo "❌ Jenkins is not running at $JENKINS_URL"
    exit 1
fi

echo ""
echo "✅ Jenkins is running"
echo ""
echo "Creating job configuration..."

# Create job config XML
cat > /tmp/jenkins-job-config.xml << 'JOBXML'
<?xml version='1.1' encoding='UTF-8'?>
<flow-definition plugin="workflow-job@1400.v7fd111b_ec82f">
  <description>Bundu Family Portfolio - Auto-deploy from GitHub</description>
  <keepDependencies>false</keepDependencies>
  <properties>
    <org.jenkinsci.plugins.workflow.job.properties.PipelineTriggersJobProperty>
      <triggers>
        <hudson.triggers.SCMTrigger>
          <spec>H/2 * * * *</spec>
          <ignorePostCommitHooks>false</ignorePostCommitHooks>
        </hudson.triggers.SCMTrigger>
      </triggers>
    </org.jenkinsci.plugins.workflow.job.properties.PipelineTriggersJobProperty>
  </properties>
  <definition class="org.jenkinsci.plugins.workflow.cps.CpsScmFlowDefinition" plugin="workflow-cps@3837.v305192405b_c0">
    <scm class="hudson.plugins.git.GitSCM" plugin="git@5.2.0">
      <configVersion>2</configVersion>
      <userRemoteConfigs>
        <hudson.plugins.git.UserRemoteConfig>
          <url>https://github.com/bryanfawcett/bundu-family.git</url>
        </hudson.plugins.git.UserRemoteConfig>
      </userRemoteConfigs>
      <branches>
        <hudson.plugins.git.BranchSpec>
          <name>*/main</name>
        </hudson.plugins.git.BranchSpec>
      </branches>
      <doGenerateSubmoduleConfigurations>false</doGenerateSubmoduleConfigurations>
      <submoduleCfg class="empty-list"/>
      <extensions/>
    </scm>
    <scriptPath>Jenkinsfile</scriptPath>
    <lightweight>true</lightweight>
  </definition>
  <triggers/>
  <disabled>false</disabled>
</flow-definition>
JOBXML

echo ""
echo "Job configuration created at /tmp/jenkins-job-config.xml"
echo ""
echo "=================================="
echo "⚠️  MANUAL STEP REQUIRED"
echo "=================================="
echo ""
echo "Since we need Jenkins admin credentials, please do this:"
echo ""
echo "1. Go to: $JENKINS_URL"
echo "2. Log in with your admin user"
echo "3. Click 'New Item'"
echo "4. Name: $JOB_NAME"
echo "5. Type: 'Pipeline'"
echo "6. Click OK"
echo ""
echo "7. In 'Build Triggers' section:"
echo "   ☑️ Poll SCM"
echo "   Schedule: H/2 * * * * (polls every 2 minutes)"
echo ""
echo "8. In 'Pipeline' section:"
echo "   - Definition: Pipeline script from SCM"
echo "   - SCM: Git"
echo "   - Repository URL: $GITHUB_REPO"
echo "   - Branch: */main"
echo "   - Script Path: Jenkinsfile"
echo ""
echo "9. Click 'Save'"
echo ""
echo "=================================="
echo "Once configured, Jenkins will:"
echo "- Check GitHub every 2 minutes for changes"
echo "- Auto-deploy when you push to main branch"
echo "- No webhook needed!"
echo "=================================="
