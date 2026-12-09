# Persistent Tweeter passoff

The server now reads and writes users, sessions, follows, stories, and feeds through the DAO interfaces backed by DynamoDB. Profile images are stored in S3. The server source and tests no longer import `FakeData`; the old web tests that exercised FakeData-backed server behavior have been removed.

## Local checks

From `tweeter-server`, run:

```powershell
npm test
npm run build
npm run bundle
```

The deployed API contract is documented in [API.md](./API.md). Demo seed and safe cleanup instructions are in [DEMO-DATA.md](./DEMO-DATA.md).

## Feed delivery

Posting returns after the story is saved. The `StoryFeedPipeName` stack output identifies the EventBridge pipe that sends story inserts to the queue at `StoryPostQueueUrl`. The follower worker reads the follower index and sends jobs to the FIFO queue at `FeedJobQueueUrl`. The jobs share one message group, so a single Lambda invocation can use the full paced write rate. Check the pipe and both mappings before testing, and inspect their dead-letter queues when delivery fails. [SQS FIFO and Lambda concurrency](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/fifo-queue-lambda-behavior.html)

The follower worker groups aliases across index pages. At 99 WCUs, one job can contain all 10,000 seed aliases. The writer paces against 99% of provisioned capacity, about 98 WCUs during the benchmark. At lower table capacity or with longer aliases, the worker sends smaller jobs to stay within the worker's runtime and the SQS message-size limit.

## Deployed API integration verification

The persistent API suite creates unique temporary users, profile images, follow relationships, and statuses. It checks registration and duplicate rejection, login success and failure, session refresh, follow constraints and counters, story/feed paging, feed preservation after unfollow, CORS behavior, and logout invalidation. It confirms a post after unfollow reached a newly added follower before checking the former follower's feed. The suite validates that the temporary accounts contain no unrelated data before removing its records. It leaves the run's data available for inspection if feed delivery is still unconfirmed. Cleanup scans the feeds table, which can consume read capacity.

Deploy the server stack using the project's SAM workflow first. Deployment changes AWS resources and must be performed deliberately. Then, from `tweeter-server`, set the values from the stack outputs and run:

```powershell
$env:RUN_PERSISTENT_API_TESTS = "YES"
$env:TWEETER_API_URL = "<ApiUrl output>"
$env:AWS_REGION = "us-east-2"
$env:USERS_TABLE_NAME = "<UsersTableName output>"
$env:AUTH_TOKENS_TABLE_NAME = "<AuthTokensTableName output>"
$env:FOLLOWS_TABLE_NAME = "<FollowsTableName output>"
$env:STORIES_TABLE_NAME = "<StoriesTableName output>"
$env:FEEDS_TABLE_NAME = "<FeedsTableName output>"
$env:PROFILE_IMAGES_BUCKET_NAME = "<ProfileImagesBucketName output>"
npm run test:integration
```

The AWS identity used for the test needs access to the API and the named tables and bucket. Without `RUN_PERSISTENT_API_TESTS=YES`, the integration suite is skipped and makes no API or AWS requests. Do not run multiple copies of this suite at once. If an assertion fails, inspect the unique `@e2e...` accounts and remove only that run's records after confirming they have no unrelated data.

## Client configuration

The web client sends requests to the base URL configured in `tweeter-web/src/model.network/ServerFacade.ts`. After deployment, set it to the stack's `ApiUrl` output (without a trailing slash) and redeploy the client if required by the course environment. The integration suite calls the API directly and does not start the web UI.

## Post Status Presenter integration test

Use two accounts reserved for this test on the deployed stack. Have the test follower follow the test author before running the test. Each run posts a unique status to the author's Story and the follower's Feed.

From `tweeter-web`, run the opt-in Jest suite using the stack's `ApiUrl` and the two accounts' credentials.

```powershell
$env:RUN_POST_STATUS_INTEGRATION = "YES"
$env:TWEETER_API_URL = "<ApiUrl output>"
$env:TWEETER_TEST_AUTHOR_ALIAS = "<test author alias>"
$env:TWEETER_TEST_AUTHOR_PASSWORD = "<test author password>"
$env:TWEETER_TEST_FOLLOWER_ALIAS = "<test follower alias>"
$env:TWEETER_TEST_FOLLOWER_PASSWORD = "<test follower password>"
npm run test:integration
```

The test uses the real Presenter, client service, and API. It checks the success toast and the newest Story entry immediately, then polls the follower's Feed for up to two minutes. The suite is skipped by default.

## Deploy the passoff build

Build and bundle the server with the local commands above. Use the existing `tweeter` stack in `us-east-2` and its deployment artifact bucket. AWS CLI packaging can prepare the SAM template when the SAM CLI is unavailable.

```powershell
$region = "us-east-2"
$stack = "tweeter"
$artifactBucket = "<existing deployment artifact bucket>"
$changeSet = "m4b-$(Get-Date -Format yyyyMMddHHmmss)"
$packaged = ".aws-sam/packaged-m4b.yaml"
New-Item -ItemType Directory -Force .aws-sam | Out-Null
aws cloudformation package --region $region --template-file template.yaml --s3-bucket $artifactBucket --output-template-file $packaged
aws cloudformation create-change-set --region $region --stack-name $stack --change-set-name $changeSet --change-set-type UPDATE --template-body "file://$packaged" --capabilities CAPABILITY_IAM --parameters ParameterKey=TableReadCapacity,UsePreviousValue=true ParameterKey=TableWriteCapacity,UsePreviousValue=true ParameterKey=FeedWriteCapacity,UsePreviousValue=true
aws cloudformation wait change-set-create-complete --region $region --stack-name $stack --change-set-name $changeSet
aws cloudformation describe-change-set --region $region --stack-name $stack --change-set-name $changeSet --query 'Changes[].ResourceChange.[LogicalResourceId,Action,Replacement]' --output table
```

Review the change set before executing it. All five existing DynamoDB tables should be retained, and the Stories table should gain its stream in place. Expect additions for the pipe, queues, workers, and their permissions. If migrating an existing standard feed-job queue to FIFO, confirm the current queues and their dead-letter queues are empty before replacement. Execute the reviewed change set with `aws cloudformation execute-change-set --region $region --stack-name $stack --change-set-name $changeSet`, then wait for `aws cloudformation wait stack-update-complete --region $region --stack-name $stack`. Check that the pipe is running and both Lambda event mappings are enabled before running the integration suites.

## Measure performance

1. Run the [performance seed](./DEMO-DATA.md#performance-seed) and keep its run ID, author alias, and sample follower alias. Prepare accounts with enough items for two pages in each view you time. The web client requests 10 items per page.
2. Record the three current CloudFormation capacity parameters. For the benchmark, update the stack with `TableReadCapacity=25`, `TableWriteCapacity=5`, and `FeedWriteCapacity=99`. Verify the deployed Feeds table shows 99 provisioned WCUs. The stack update applies the same capacity to the workers' configuration. Keep this profile across all trials and restore the recorded values once testing or passoff is finished. [DynamoDB capacity decrease quotas](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/ServiceQuotas.html)
3. Post once as the performance author to warm up the pipeline and open Feed, Story, Followers, and Followees to warm up the paged views. Let both queues drain, including visible, delayed, and in-flight messages. Check their dead-letter queues and the stream pipe if delivery stalls. [SQS queue metrics](https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-available-cloudwatch-metrics.html)
4. After warming up, make a fresh uniquely identifiable post. In browser DevTools, record the post button click through the first visible `Successfully Posted!` toast. Record the request body's `status.timestamp` in milliseconds and the author's alias. Time the first and next page of Feed, Story, Followers, and Followees from the view or scroll action to the new items appearing. The limit is under 1,000 ms per measurement.
5. In CloudWatch Logs Insights, select the `FeedJobFunction` log group and run the query below. Use the author alias and timestamp from step 4 to identify the post. At 99 WCUs, the seed's 10,000 followers produce one job that writes DynamoDB batches of at most 25 entries. Use the POST response's AWS `Date` header minus the time from the click to the response headers as the estimated start on AWS's clock. Compare that start with the last job completion. The result must be under 120,000 ms. Repeat after the queues drain to reduce reliance on accumulated DynamoDB burst capacity. [Course performance procedure](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4b/performance-test.md)

```text
fields @timestamp, @message
| parse @message /(?<payload>\{"event":"Feed job completed".*\})/
| fields jsonParse(payload) as job
| filter job.authorAlias = "@m4b<run-id>author" and job.timestamp = <post-timestamp>
| stats min(toMillis(@timestamp)) as firstCompletionMs, max(job.recipientCount) as recipients by job.firstFollowerAlias
| stats count(*) as jobs, sum(recipients) as recipients, max(firstCompletionMs) as lastCompletionMs
```

After the timed run and queue drain, verify the exact feed keys independently. From a shell with the deployed `FEEDS_TABLE_NAME`, AWS credentials, and region configured, substitute the observed timestamp and seed run ID below. This scan assumes the benchmark read capacity of 25 RCUs and paces pages at 20 RCUs per second.

```powershell
$runId = "<seed run ID>"
$timestamp = [long]"<post timestamp>"
$authorAlias = "@m4b${runId}author"
$scanInput = @{
  TableName = $env:FEEDS_TABLE_NAME
  Limit = 1200
  ReturnConsumedCapacity = "TOTAL"
  ProjectionExpression = "ownerAlias"
  FilterExpression = "#sortKey = :postKey"
  ExpressionAttributeNames = @{ "#sortKey" = "feedSortKey" }
  ExpressionAttributeValues = @{ ":postKey" = @{ S = ("{0:D16}#{1}" -f $timestamp, $authorAlias) } }
}
$scanFile = Join-Path (Get-Location) ".aws-sam/benchmark-scan.json"
$actual = [System.Collections.Generic.HashSet[string]]::new()
do {
  $pageTimer = [System.Diagnostics.Stopwatch]::StartNew()
  $scanInput | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $scanFile -Encoding ascii
  $scanJson = aws dynamodb scan --cli-input-json "file://$scanFile" --no-paginate --output json --no-cli-pager
  if ($LASTEXITCODE -ne 0) { throw "Feed verification scan failed" }
  $page = $scanJson | ConvertFrom-Json
  foreach ($item in $page.Items) { [void]$actual.Add($item.ownerAlias.S) }
  $scanInput.ExclusiveStartKey = $page.LastEvaluatedKey
  if ($page.LastEvaluatedKey) {
    $waitMs = [int][Math]::Ceiling(1000 * $page.ConsumedCapacity.CapacityUnits / 20) - $pageTimer.ElapsedMilliseconds
    if ($waitMs -gt 0) { Start-Sleep -Milliseconds $waitMs }
  }
} while ($page.LastEvaluatedKey)
$expected = @(1..10000 | ForEach-Object { "@m4b${runId}f{0:D5}" -f $_ })
if (!$actual.SetEquals([string[]]$expected)) { throw "Feed keys do not match the seed" }
```

Use these commands to set the benchmark profile and restore the original values. Run the restore command after collecting the measurements, including if a trial fails.

```powershell
$original = @(
  (aws cloudformation describe-stacks --region $region --stack-name $stack --query 'Stacks[0].Parameters' --output json | ConvertFrom-Json) |
    ForEach-Object { "ParameterKey=$($_.ParameterKey),ParameterValue=$($_.ParameterValue)" }
)
aws cloudformation update-stack --region $region --stack-name $stack --use-previous-template --capabilities CAPABILITY_IAM --parameters ParameterKey=TableReadCapacity,ParameterValue=25 ParameterKey=TableWriteCapacity,ParameterValue=5 ParameterKey=FeedWriteCapacity,ParameterValue=99
aws cloudformation wait stack-update-complete --region $region --stack-name $stack

# After testing or passoff
aws cloudformation update-stack --region $region --stack-name $stack --use-previous-template --capabilities CAPABILITY_IAM --parameters @original
aws cloudformation wait stack-update-complete --region $region --stack-name $stack
```

## Verification record

On December 8, 2026, the existing `tweeter` stack was updated in place. The persistent API suite passed all five tests and the deployed Jest Presenter integration test passed. The performance seed verified 10,000 follower relationships and restored the Users, Follows, and follower-index capacity.

During tuning at 99 WCUs, two 5,000-recipient jobs on the standard queue sometimes ran concurrently and sometimes ran back to back. The last sequential trial took 207.6 seconds. The FIFO queue lets one 10,000-recipient job use the full paced rate without depending on a second invocation starting.

The deployed FIFO build produced these Chrome action-to-render latencies at the benchmark capacity.

| View | First pass, first page | First pass, next page | Warm first page | Warm next page |
| --- | ---: | ---: | ---: | ---: |
| Story | 958 ms | 543 ms | 330 ms | 538 ms |
| Feed | 416 ms | 540 ms | 323 ms | 538 ms |
| Followers | 1,081 ms | 404 ms | 377 ms | 393 ms |
| Followees | 971 ms | 401 ms | 380 ms | 394 ms |

The initial Followers sample was 1,081 ms and a separate cold Post Status sample was 1,012 ms. The timed passoff uses the warm requests. The deployed Jest Presenter integration passed after the FIFO migration.

Two FIFO trials at 99 provisioned feed WCUs used the same 10,000-follower seed. The browser measured click to toast. CloudWatch measured the completion of the FIFO feed job for each post. A separate DynamoDB scan confirmed every expected feed key for both posts.

| Trial | Status timestamp | Post Status | Fan-out |
| --- | ---: | ---: | ---: |
| 1 | 1796789129345 | 473 ms | 105.721 s |
| 2 | 1796789258055 | 570 ms | 105.208 s |

AWS rolled back the first restore because the tables had reached their decrease quota. The subsequent restore succeeded. All five tables were verified at 1 RCU, with 5 WCUs for Feeds and 1 WCU for each other table. The follower index was verified at 1 RCU and 1 WCU.

After the duplication cleanup was deployed at the restored capacity, the live Jest Presenter integration passed again. Chrome verified follower-link and browser-back navigation. The warm browser post took 567 ms, and the warm page measurements ranged from 381 to 704 ms across the four paged views.

Keep the benchmark evidence available for passoff. Submit the attribution log to **Milestone 4B Documents** in Canvas before meeting with the TA.
