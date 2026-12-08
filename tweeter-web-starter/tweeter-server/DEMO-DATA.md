# Demo data

The seed command creates two accounts with a unique run ID. The follower follows the author, and the author publishes twelve statuses. Open the author's Story and the follower's Feed to demonstrate scrolling. Both accounts use the same generated password, which the command prints once.

## Seed

Run from `tweeter-server` after deploying the stack with the story stream, EventBridge pipe, and SQS workers. The script waits for the follow relationship to appear in the follower index before posting and waits up to two minutes for all statuses to reach the follower's feed. Configure AWS credentials with access to the tables, follower index, and profile image bucket. Set the table and bucket environment variables to the physical resource names from the stack.

```powershell
$env:AWS_REGION = "us-east-2"
$env:USERS_TABLE_NAME = "your-users-table"
$env:AUTH_TOKENS_TABLE_NAME = "your-auth-tokens-table"
$env:FOLLOWS_TABLE_NAME = "your-follows-table"
$env:STORIES_TABLE_NAME = "your-stories-table"
$env:FEEDS_TABLE_NAME = "your-feeds-table"
$env:PROFILE_IMAGES_BUCKET_NAME = "your-profile-images-bucket"
npm run seed:demo -- --seed --confirm
```

The command prints the run ID, both aliases, the shared password, and a cleanup command. It saves a manifest under `.demo-seeds/<run-id>.json` and credentials under `.demo-seeds/<run-id>.credentials.json`. The credentials file is ignored by Git and contains the password in plain text; keep it private. The manifest itself contains only aliases, image keys, and status timestamps/content.

## Cleanup

Use the printed run ID with the explicit confirmation flag. If a seed timed out or ended during posting, let any in-flight work finish and check the pipe and both SQS queues before cleanup.

```powershell
$runId = "paste-the-run-id"
npm run seed:demo -- --cleanup $runId --confirm
```

Cleanup validates the accounts, their follow counts, and their story/feed contents before deleting anything. It stops if either demo account has extra follow relationships or unseeded story/feed items, or if demo statuses remain in another user's feed (including a former follower's feed). Remove those passoff changes manually and retry. It deletes only the seed run's story and feed keys, the demo accounts and their profile images, the relationship between the demo accounts, and auth tokens belonging to their unique aliases. Cleanup scans the AuthTokens table and the Feeds table because neither has an index for those checks; these scans may consume read capacity. After successful cleanup, the script removes the manifest and credentials file.

The commands require `--seed` or `--cleanup <run-id>` plus `--confirm`; running the script without these arguments performs no AWS writes. They do not deploy or change the stack.

## Performance seed

Run from `tweeter-server` with AWS credentials that can describe and update the capacity of the Users and Follows tables, write seed records, and read the follower index. Use the physical table names from the stack.

```powershell
$env:AWS_REGION = "us-east-2"
$env:USERS_TABLE_NAME = "<UsersTableName output>"
$env:FOLLOWS_TABLE_NAME = "<FollowsTableName output>"
npm run seed:performance -- --seed --confirm
```

The script creates one login-ready author and 10,000 followers with unique aliases and no profile uploads. It verifies every relationship through the follower index, checks the author's stored follower count, and checks the first and last followers' stored counts. Use the printed author and sample follower aliases with the password in the ignored `.performance-seeds/<run-id>.json` manifest. Keep that file private and wait for the run to finish before using the accounts.

During the run, the script raises Users, Follows, and follower-index write capacity to at least 200 WCUs. It also raises the follower index to at least 25 RCUs for verification. It restores the saved capacity values after the run. Run one seed at a time against these tables and make capacity changes outside the seed run. [Course batch-write example](https://github.com/BYU-CS-340/softwaredesign/blob/main/tweeter/milestone-4a/dynamodb-batch-write-example.md)

If the run is interrupted, resume from the saved batch using the printed run ID. To restore capacity without resuming the seed, use `--restore`.

```powershell
$runId = "<printed run ID>"
npm run seed:performance -- --resume $runId --confirm
npm run seed:performance -- --restore $runId --confirm
```

If a forcibly terminated process leaves `.performance-seeds/seed.lock` behind, verify that the process has stopped before removing that lock file. Keep the manifest so the restore command can recover the original settings.
