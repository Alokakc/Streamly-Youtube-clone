# Jenkins controller, fully configured as code:
#   plugins.txt  -> installed at build time (no clicking through the setup wizard)
#   casc/        -> security, credentials, the build agent and all jobs (JCasC + Job DSL)
FROM jenkins/jenkins:lts-jdk21

ENV JAVA_OPTS="-Djenkins.install.runSetupWizard=false" \
    CASC_JENKINS_CONFIG=/usr/share/jenkins/casc

COPY --chown=jenkins:jenkins plugins.txt /usr/share/jenkins/ref/plugins.txt
RUN jenkins-plugin-cli --plugin-file /usr/share/jenkins/ref/plugins.txt

COPY --chown=jenkins:jenkins casc/ /usr/share/jenkins/casc/
