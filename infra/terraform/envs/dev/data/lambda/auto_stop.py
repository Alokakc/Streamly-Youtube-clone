"""Keep a stopped RDS instance stopped.

AWS starts a stopped DB instance again after 7 days (RDS-EVENT-0154). This
function runs on every "DB instance started" event (RDS-EVENT-0088) and stops
the instance again, but only if that start was AWS's automatic one and the
platform is not running. Starts made by the pipeline are left alone.
"""
import os

import boto3

rds = boto3.client("rds")
ssm = boto3.client("ssm")

DB_ID = os.environ["DB_INSTANCE_ID"]
PLATFORM_MARKER = os.environ["PLATFORM_MARKER_PARAMETER"]
AUTO_START_TEXT = "exceeding the maximum allowed time"


def platform_running():
    try:
        ssm.get_parameter(Name=PLATFORM_MARKER)
        return True
    except ssm.exceptions.ParameterNotFound:
        return False


def started_by_aws():
    events = rds.describe_events(SourceIdentifier=DB_ID, SourceType="db-instance", Duration=240)["Events"]
    return any(AUTO_START_TEXT in e.get("Message", "") for e in events)


def handler(event, context):
    if not started_by_aws():
        print(f"{DB_ID}: started on purpose, leaving it running")
        return "kept"
    if platform_running():
        print(f"{DB_ID}: automatic start, but the platform is up ({PLATFORM_MARKER} exists); leaving it running")
        return "kept"
    status = rds.describe_db_instances(DBInstanceIdentifier=DB_ID)["DBInstances"][0]["DBInstanceStatus"]
    if status != "available":
        print(f"{DB_ID}: status {status}, nothing to do")
        return status
    rds.stop_db_instance(DBInstanceIdentifier=DB_ID)
    print(f"{DB_ID}: automatic start after 7 days stopped, platform down: stopping it again")
    return "stopped"
