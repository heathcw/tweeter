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

Posting returns after the story is saved. The `StoryFeedPipeName` stack output identifies the EventBridge pipe that sends story inserts to the queue at `StoryPostQueueUrl`. The follower worker reads the follower index and sends jobs to `FeedJobQueueUrl`. Two feed writer invocations can run concurrently. Check the pipe and both mappings before testing, and inspect their dead-letter queues when delivery fails.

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
