# AI attribution

## 2026-11-13: tweeter-web-starter/tweeter-shared/src/model/domain/User.ts, tweeter-web-starter/tweeter-shared/src/model/domain/Status.ts, tweeter-web-starter/tweeter-shared/src/model/domain/AuthToken.ts, tweeter-web-starter/tweeter-shared/src/index.ts, tweeter-web-starter/tweeter-shared/src/model/net/TweeterRequest.ts (new file), tweeter-web-starter/tweeter-shared/src/model/net/TweeterResponse.ts (new file), tweeter-web-starter/tweeter-shared/src/model/net/PagedItemRequest.ts (new file), tweeter-web-starter/tweeter-shared/src/model/net/PagedItemResponse.ts (new file), tweeter-web-starter/tweeter-server/package.json (new file), tweeter-web-starter/tweeter-server/tsconfig.json (new file), tweeter-web-starter/tweeter-server/src/index.ts (new file), tweeter-web-starter/tweeter-server/.gitignore (new file), tweeter-web-starter/package.json, tweeter-web-starter/package-lock.json, AI-ATTRIBUTION.md (new file)

- Tool: Cursor (Grok 4.7)
- Task: Add the shared request, response, and DTO contracts for Milestone 3, and create the tweeter-server module with a dependency on tweeter-shared. No feature logic yet.
- Review: Examined the created DTO objects and request and response classes. It all seems good to me

## 2026-11-13: tweeter-web-starter/tweeter-shared/src/model/net/RegisterRequest.ts (new file), tweeter-web-starter/tweeter-shared/src/model/net/AuthResponse.ts (new file), tweeter-web-starter/tweeter-shared/src/index.ts, tweeter-web-starter/tweeter-server/src/service/ClientError.ts (new file), tweeter-web-starter/tweeter-server/src/service/UserService.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/ApiGateway.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/RegisterLambda.ts (new file), tweeter-web-starter/tweeter-server/template.yaml (new file), tweeter-web-starter/tweeter-server/.gitignore, tweeter-web-starter/tweeter-server/package.json, tweeter-web-starter/package-lock.json, tweeter-web-starter/tweeter-web/src/model.network/ClientCommunicator.ts (new file), tweeter-web-starter/tweeter-web/src/model.network/ServerFacade.ts (new file), tweeter-web-starter/tweeter-web/src/model.service/UserService.ts, AI-ATTRIBUTION.md

- Tool: Cursor (Grok 4.7)
- Task: Implement the register feature end to end. Add the register request and auth response, a server UserService that returns FakeData, a register lambda, a SAM route for POST /auth/register, and a client ServerFacade that UserService.register calls.
- Review: ServerFacade and ApiGateway had errors which I told AI to fix. Other than the errors, the register lambda looks good and works well.

## 2026-11-13: tweeter-web-starter/tweeter-shared/src/model/net/LoginRequest.ts (new file), tweeter-web-starter/tweeter-shared/src/model/net/LogoutRequest.ts (new file), tweeter-web-starter/tweeter-shared/src/model/net/GetUserRequest.ts (new file), tweeter-web-starter/tweeter-shared/src/model/net/GetUserResponse.ts (new file), tweeter-web-starter/tweeter-shared/src/index.ts, tweeter-web-starter/tweeter-server/src/service/UserService.ts, tweeter-web-starter/tweeter-server/src/lambda/LoginLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/LogoutLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/GetUserLambda.ts (new file), tweeter-web-starter/tweeter-server/template.yaml, tweeter-web-starter/tweeter-server/package.json, tweeter-web-starter/tweeter-web/src/model.network/ServerFacade.ts, tweeter-web-starter/tweeter-web/src/model.service/UserService.ts, AI-ATTRIBUTION.md

- Tool: Cursor (Grok 4.7)
- Task: Connect login, logout, and get user to their own lambdas. Login returns the FakeData user and token. Logout and get user send the auth token in the JSON body. The server does not check the token value yet.
- Review: login, logout, and register lambda functions all look good and function correctly.

## 2026-11-13: tweeter-web-starter/tweeter-shared/src/model/net/PostStatusRequest.ts (new file), tweeter-web-starter/tweeter-shared/src/index.ts, tweeter-web-starter/tweeter-server/src/service/StatusService.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/PostStatusLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/StoryLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/FeedLambda.ts (new file), tweeter-web-starter/tweeter-server/template.yaml, tweeter-web-starter/tweeter-server/package.json, tweeter-web-starter/tweeter-web/src/model.network/ServerFacade.ts, tweeter-web-starter/tweeter-web/src/model.service/StatusService.ts, AI-ATTRIBUTION.md

- Tool: Cursor (Grok 4.7)
- Task: Connect post status, story, and feed to their own lambdas. Story and feed use the shared paged request and return FakeData status pages. Post status accepts a status and does not store it.
- Review: No errors this time. FeedLambda and StoryLambda are very similar and probably don't need to be separate functions. We will deal with that later.

## 2026-11-14: tweeter-web-starter/tweeter-shared/src/model/net/FollowRequests.ts (new file), tweeter-web-starter/tweeter-shared/src/index.ts, tweeter-web-starter/tweeter-server/src/service/FollowService.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/followHandlers.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/FollowLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/UnfollowLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/IsFollowerLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/FollowerCountLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/FolloweeCountLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/FollowerListLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/FolloweeListLambda.ts (new file), tweeter-web-starter/tweeter-server/template.yaml, tweeter-web-starter/tweeter-server/package.json, tweeter-web-starter/tweeter-web/src/model.network/ServerFacade.ts, tweeter-web-starter/tweeter-web/src/model.service/FollowService.ts, AI-ATTRIBUTION.md

- Tool: Cursor (Grok 4.7)
- Task: Connect the seven follow features to their own lambdas. Follow and unfollow return both counts. The list routes reuse the paged request. Counts and is-follower still come from FakeData. Shared handler helpers keep the similar lambdas from copying the same code.
- Review: This all looks good to me and appears to work fine

## 2026-11-15: tweeter-web-starter/tweeter-web/test/model.network/ServerFacade.test.ts (new file), tweeter-web-starter/tweeter-web/test/model.service/StatusService.test.ts (new file), tweeter-web-starter/tweeter-web/package.json, tweeter-web-starter/package-lock.json, AI-ATTRIBUTION.md

- Tool: Cursor (Grok 4.7)
- Task: Add integration tests that call the deployed API. ServerFacade tests cover register, a follower page, and follower count. StatusService tests a successful story page against FakeData values.
- Review: I like how the tests follow the pattern of descirbe, beforeeach, it, and expect. However, they use no mocks or spies

## 2026-11-16: tweeter-api-swagger.yaml (new file), post-status-sequence.pdf (new file), AI-ATTRIBUTION.md

- Tool: Cursor (Grok 4.7)
- Task: Publish API documentation version 1.0 for the dev stage and export the Swagger file with API Gateway extensions. Each POST method has a description and documents status codes 200, 400, and 500. Draw the sequence diagram for a successful status post, from PostStatus.submitPost through API Gateway to listener.displayInfoMessage("Status posted!", 2000).
- Review: The sequence is clean and easy to follow. The yaml had most of what it needed except for integration responses.

## 2026-11-17: tweeter-api-swagger.yaml, AI-ATTRIBUTION.md

- Tool: Cursor (Grok 4.7)
- Task: Add integration responses for HTTP 200, 400, and 500 on each POST method, deploy them to the dev stage, and export the Swagger file again. The lambda stays a proxy integration. A normal login still returns 200, and an empty alias still returns 400.
- Review: Now everything is great and very well documented.

## 2026-11-20: tweeter-web-starter/tweeter-server/src/dao/PersistenceTypes.ts (new file), tweeter-web-starter/tweeter-server/src/dao/UserDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/AuthTokenDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/ImageDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/FollowDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/StoryDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/FeedDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/DaoFactory.ts (new file), tweeter-web-starter/tweeter-server/src/dao/index.ts (new file), tweeter-web-starter/tweeter-server/src/index.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Define database-agnostic DAO interfaces for users, sessions, profile images, follows, stories, and feeds. Add persistence records, a generic page type, and an abstract DAO factory so services can receive data access dependencies without knowing which database implements them.
- Review: The DAO interfaces are split cleanly with a useful DAOFactory. Looks good to me.

## 2026-11-20: tweeter-web-starter/tweeter-server/src/dao/dynamodb/PersistenceConfig.ts (new file), tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbClient.ts (new file), tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbItems.ts (new file), tweeter-web-starter/tweeter-server/src/dao/dynamodb/index.ts (new file), tweeter-web-starter/tweeter-server/package.json, tweeter-web-starter/tweeter-server/tsconfig.json, tweeter-web-starter/package-lock.json, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Install the AWS SDK v3 DynamoDB and S3 clients plus bcryptjs and its requested type package. Add a reusable DynamoDB document client, deferred environment-based table configuration, concrete DynamoDB item types, record conversion helpers, DynamoDB TTL conversion, and a deterministic feed sort-key helper.
- Review: The interfaces describing DB structure look good, and so do the functions describing DB access.

## 2026-11-20: tweeter-web-starter/tweeter-server/template.yaml, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Define provisioned DynamoDB tables for users, authentication tokens, follows, stories, and precomputed feeds; add the inverse follows index and token TTL; define the encrypted public profile-image S3 bucket; inject resource names into every Lambda; and grant each Lambda table- and bucket-scoped access for only its feature set.
- Review: Tables added to the yaml file in preparation for deployment to AWS. Looks good to me.

## 2026-11-20: tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbUserDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/dynamodb/index.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Implement the DynamoDB user DAO with conditional alias creation, strongly consistent single-user reads, ordered batch reads, duplicate-key handling, 100-key chunking, and exponential retries for unprocessed batch keys.
- Review: The UserDAO looks and works great. Get and create users.

## 2026-11-21: tweeter-web-starter/tweeter-server/src/dao/InvalidImageError.ts (new file), tweeter-web-starter/tweeter-server/src/dao/index.ts, tweeter-web-starter/tweeter-server/src/dao/s3/S3Client.ts (new file), tweeter-web-starter/tweeter-server/src/dao/s3/S3ImageDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/s3/index.ts (new file), tweeter-web-starter/tweeter-server/src/index.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Implement the S3 profile-image DAO with reusable client configuration, strict base64 validation, supported extension and file-signature checks, safe object keys, correct image content types, public URLs, and deletion for registration cleanup.
- Review: The image interaction for s3 looks good to me. This code handles s3 security.

## 2026-11-21: tweeter-web-starter/tweeter-server/src/dao/AuthTokenDao.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbAuthTokenDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/dynamodb/index.ts, tweeter-web-starter/tweeter-server/src/service/AuthorizationService.ts (new file), tweeter-web-starter/tweeter-server/src/service/PasswordHasher.ts (new file), tweeter-web-starter/tweeter-server/src/service/UnauthorizedError.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/ApiGateway.ts, tweeter-web-starter/tweeter-server/src/index.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Implement conditional authentication-token persistence, exact expiration checks, DynamoDB TTL cleanup values, ten-minute sliding inactivity windows, session creation and logout, bcrypt password hashing and comparison, and CORS-bearing HTTP 401 responses for unauthorized requests.
- Review: Sessions implemented. Uses Bcrypt for passwords and sessions last 10 minutes. Overall, security looks good.

## 2026-11-21: tweeter-web-starter/tweeter-server/src/dao/UserDao.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbUserDao.ts, tweeter-web-starter/tweeter-server/src/service/UserService.ts, tweeter-web-starter/tweeter-server/src/lambda/RegisterLambda.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Replace dummy registration with injected DynamoDB, S3, bcrypt, and authorization dependencies. Normalize and validate aliases, reject duplicates, hash passwords, upload unique profile images, initialize counts, persist users, create sessions, and roll back the user and image if a later registration step fails.
- Review: Registration works now with password hashing, creating an authtoken, and even uploading images

## 2026-11-21: tweeter-web-starter/tweeter-server/src/service/UserService.ts, tweeter-web-starter/tweeter-server/src/lambda/LoginLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/LogoutLambda.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Replace dummy login and logout with injected persistence. Normalize login aliases, load the stored user, compare bcrypt hashes, return the same unauthorized response for an unknown alias or wrong password, create a fresh session on login, and authenticate then delete the exact session on logout.
- Review: Now the login and logout work like the registration. It uses bcrypt, receieves and authtoken, starts and ends a session

## 2026-11-21: tweeter-web-starter/tweeter-server/src/dao/DaoFactory.ts, tweeter-web-starter/tweeter-server/src/dao/index.ts, tweeter-web-starter/tweeter-server/src/dao/aws/AwsDaoFactory.ts (new file), tweeter-web-starter/tweeter-server/src/dao/aws/index.ts (new file), tweeter-web-starter/tweeter-server/src/index.ts, tweeter-web-starter/tweeter-server/src/lambda/ServiceProvider.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/RegisterLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/LoginLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/LogoutLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/GetUserLambda.ts, tweeter-web-starter/tweeter-server/src/service/UserService.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Add an AWS implementation of the user DAO factory and a shared Lambda composition root. Refactor UserService to receive its abstract factory and shared authorization/password dependencies, remove repeated Lambda wiring, replace get-user FakeData with authenticated DynamoDB lookup, normalize aliases, and refresh token activity.
- Review: Lots of duplication removal which is great. looks good overall

## 2026-11-21: tweeter-web-starter/tweeter-server/src/dao/DaoFactory.ts, tweeter-web-starter/tweeter-server/src/dao/aws/AwsDaoFactory.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbFollowDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/dynamodb/index.ts, tweeter-web-starter/tweeter-server/src/dao/index.ts, tweeter-web-starter/tweeter-server/src/index.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Implement the DynamoDB follow DAO with atomic conditional transactions that create or delete relationships while updating both users' counters, strongly consistent relationship checks, alphabetical follower/followee pagination through the inverse index and primary key, accurate lookahead-based pagination flags, complete follower retrieval for feed fan-out, and abstract-factory wiring.
- Review: The followDAO now allows for CRUD of the follow table on AWS. get followers, create follow, delete follow. all look good

## 2026-11-22: tweeter-web-starter/tweeter-server/src/service/FollowService.ts, tweeter-web-starter/tweeter-server/src/lambda/ServiceProvider.ts, tweeter-web-starter/tweeter-server/src/lambda/FollowLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/UnfollowLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/IsFollowerLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/FollowerCountLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/FolloweeCountLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/FollowerListLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/FolloweeListLambda.ts, tweeter-web-starter/tweeter-server/template.yaml, tweeter-web-starter/tweeter-web/src/presenter/UserInfoPresenter.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Replace dummy follow, unfollow, and is-follower behavior with authenticated persistent operations. Derive the acting user only from the token, reject self-follow, duplicate follow, invalid unfollow, missing users, and bad aliases, return persisted target counts, share the injected FollowService across Lambdas, grant is-follower least-privilege user reads, and make the client switch back to the Follow state after a successful unfollow.
- Review: Now follow and unfollow work

## 2026-11-22: tweeter-web-starter/tweeter-server/src/service/FollowService.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Replace the remaining FakeData-based follower/followee counts and lists with authenticated DAO access. Read persisted counters, normalize and validate aliases and page sizes, page relationship aliases alphabetically in both directions, preserve that order through DynamoDB batch user lookup, map records to domain users, and retain accurate cursor and has-more behavior.
- Review: Follower and followee counts look good

## 2026-11-22: tweeter-web-starter/tweeter-server/src/dao/StoryDao.ts, tweeter-web-starter/tweeter-server/src/dao/DaoFactory.ts, tweeter-web-starter/tweeter-server/src/dao/aws/AwsDaoFactory.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbStoryDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/dynamodb/index.ts, tweeter-web-starter/tweeter-server/src/dao/index.ts, tweeter-web-starter/tweeter-server/src/index.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Implement the DynamoDB story DAO with complete status and author snapshots, conditional duplicate-key protection, strongly consistent newest-first queries, timestamp cursors, one-item lookahead for accurate has-more values, page and cursor validation, and abstract-factory wiring.
- Review: The put status and get story functions look good.

## 2026-11-22: tweeter-web-starter/tweeter-server/src/service/StatusService.ts, tweeter-web-starter/tweeter-server/src/lambda/ServiceProvider.ts, tweeter-web-starter/tweeter-server/src/lambda/PostStatusLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/StoryLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/FeedLambda.ts, tweeter-web-starter/tweeter-server/template.yaml, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Replace dummy post-status and story behavior with authenticated persistence. Derive the author from the token and persisted user rather than trusting request profile data, validate post text, 280-character length, timestamps, aliases, page sizes, and cursors, reject duplicate timestamp keys, return newest-first story pages, share the injected StatusService across Lambdas, and grant least-privilege Users-table reads.
- Review: Implemented post status in the status service. Looks good to me.

## 2026-11-22: tweeter-web-starter/tweeter-server/src/dao/FeedDao.ts, tweeter-web-starter/tweeter-server/src/dao/DaoFactory.ts, tweeter-web-starter/tweeter-server/src/dao/aws/AwsDaoFactory.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbFeedDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/dynamodb/index.ts, tweeter-web-starter/tweeter-server/src/dao/index.ts, tweeter-web-starter/tweeter-server/src/index.ts, AI-ATTRIBUTION.md

- Tool: Cursor (GPT-5.6 Sol)
- Task: Implement the DynamoDB precomputed-feed DAO with status and author snapshots, owner deduplication, 25-item batch-write chunking, exponential retries for unprocessed writes, deterministic timestamp-and-author sort keys, strongly consistent newest-first queries, exact status cursors, lookahead-based has-more values, validation, and abstract-factory wiring.
- Review: Data access object for feed looks great. All good and approved.

## 2026-11-23: tweeter-web-starter/tweeter-server/src/service/StatusService.ts, AI-ATTRIBUTION.md

- Tool: Codex (GPT-6 Luna)
- Task: Fan each successfully stored status out to the author's current followers and the author's own feed, replace FakeData feed retrieval with authenticated precomputed-feed pagination, preserve existing feed items on unfollow, and validate feed requests and stored statuses.
- Review: Looks good to me.

## 2026-11-23: tweeter-web-starter/tweeter-server/src/lambda/ApiGateway.ts, tweeter-web-starter/tweeter-server/API.md, AI-ATTRIBUTION.md

- Tool: Codex (GPT-6 Luna)
- Task: Confirm all token-bearing service operations authenticate; standardize Lambda proxy errors as CORS-enabled 400, 401, or sanitized 500 responses; validate that request bodies are JSON objects; and document the fourteen API routes, request/response fields, authorization, error statuses, and CORS behavior.
- Review: Local handling of API responses and documentation. This all looks good to me.

## 2026-11-23: tweeter-web-starter/tweeter-server/test/services.test.ts (new file), tweeter-web-starter/tweeter-server/tsconfig.test.json (new file), tweeter-web-starter/tweeter-server/package.json, tweeter-web-starter/tweeter-server/.gitignore, AI-ATTRIBUTION.md

- Tool: Codex (GPT-6 Luna)
- Task: Configure server unit tests with ts-mockito DAO mocks and spies, cover password hashing and login, session sliding expiration and logout, service follow constraints, DynamoDB transactional follow writes, alphabetical pagination, story/feed cursor handling, fan-out to current followers, and preserving existing feed entries after unfollow.
- Review: Initially, this commit was quite poor and did not use ts-mockito or jest and instead duplicated a lot of code. I worked with AI to use mocks and spies instead to avoud code duplication and this commit is better now.

## 2026-11-23: tweeter-web-starter/tweeter-server/src/scripts/seedDemoData.ts (new file), tweeter-web-starter/tweeter-server/DEMO-DATA.md (new file), tweeter-web-starter/tweeter-server/package.json, tweeter-web-starter/tweeter-server/.gitignore, AI-ATTRIBUTION.md

- Tool: Codex (GPT-6 Luna)
- Task: Add an explicitly confirmed AWS demo seed and cleanup workflow that creates two randomly named accounts, uploads their profile images, relates them, publishes twelve statuses into stories and precomputed feeds, stores a local manifest, and refuses cleanup if the accounts or their story/feed data contain unrelated passoff changes.
- Review: The app is prepared to stop using fake data. Login and register work now. Redeploying the APIs should get rid of the fake story and feed data. Looks good other than that.

## 2026-11-23: tweeter-web-starter/tweeter-server/test/persistentApi.integration.test.ts (new file), tweeter-web-starter/tweeter-server/test/services.test.ts, tweeter-web-starter/tweeter-server/src/service/ClientError.ts, tweeter-web-starter/tweeter-server/src/lambda/ApiGateway.ts, tweeter-web-starter/tweeter-server/src/scripts/seedDemoData.ts, tweeter-web-starter/tweeter-server/src/dao/aws/AwsDaoFactory.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbUserFollowDao.ts (new file), tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbFollowDao.ts (deleted), tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbUserDao.ts (deleted), tweeter-web-starter/tweeter-server/src/dao/dynamodb/index.ts, tweeter-web-starter/tweeter-server/package.json, tweeter-web-starter/tweeter-server/template.yaml, tweeter-web-starter/tweeter-server/DEMO-DATA.md, tweeter-web-starter/tweeter-server/PASSOFF.md (new file), tweeter-web-starter/tweeter-web/src/App.tsx, tweeter-web-starter/tweeter-web/test/model.network/ServerFacade.test.ts (deleted), tweeter-web-starter/tweeter-web/test/model.service/StatusService.test.ts (deleted), AI-ATTRIBUTION.md

- Tool: Codex (GPT-6 Luna)
- Task: Replace FakeData-coupled web integration tests with opt-in persistent API end-to-end coverage, document deployment/passoff verification, test Lambda proxy error CORS behavior, remove the last FakeData reference from server code, preserve future demo-seed credentials locally, log sanitized 500 failures to CloudWatch, grant the Feed Lambda least-privilege access to the Users table required for feed authorization, give each client scroller route its own presenter instance to prevent list/service reuse across tabs, and consolidate Users and Follows table persistence into one concrete DAO shared by both service interfaces to satisfy exclusive table ownership while preserving atomic counters.
- Review: Deployed to AWS, remove fakedata, debugged between two demo users

## 2026-12-06: tweeter-web-starter/tweeter-server/template.yaml, tweeter-web-starter/tweeter-server/package.json, AI-ATTRIBUTION.md

- Tool: Codex (GPT-6.2 Sol)
- Task: Plan Milestone 4B with the student, update the SAM Lambda runtime and esbuild targets to Node.js 22, and set the feed write-capacity parameter maximum to 99 WCUs for the stricter passoff rubric.
- Review: This all looks good to me and is prepared well.

## 2026-12-06: tweeter-web-starter/tweeter-server/src/dao/FeedDao.ts, tweeter-web-starter/tweeter-server/src/dao/StoryDao.ts, tweeter-web-starter/tweeter-server/src/dao/aws/AwsDaoFactory.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbFeedDao.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbItems.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbStoryDao.ts, tweeter-web-starter/tweeter-server/src/scripts/seedDemoData.ts, tweeter-web-starter/tweeter-server/template.yaml, tweeter-web-starter/tweeter-server/test/persistentApi.integration.test.ts, tweeter-web-starter/tweeter-server/test/services.test.ts, AI-ATTRIBUTION.md

- Tool: Codex (GPT-6.2 Sol)
- Task: Keep feed writes small by measuring snapshot size in UTF-8 and using existing feed keys to reference oversized story snapshots. Batch-read referenced stories while preserving feed order and pagination. Scope story reads to the feed Lambda, update cleanup for both row formats, and test oversized Unicode posts, mixed rows, and partial batch reads.
- Review: The code to keep the feed writes small and to paginate reads looks good to me.

## 2026-12-07: tweeter-web-starter/package-lock.json, tweeter-web-starter/tweeter-server/package.json, tweeter-web-starter/tweeter-server/src/dao/FeedDao.ts, tweeter-web-starter/tweeter-server/src/dao/FollowDao.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbFeedDao.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbUserFollowDao.ts, tweeter-web-starter/tweeter-server/src/lambda/FeedJobLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/FeedQueue.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/FollowFetcherLambda.ts (new file), tweeter-web-starter/tweeter-server/src/lambda/SendFeedJobs.ts (new file), tweeter-web-starter/tweeter-server/test/feedWorkers.test.ts (new file), AI-ATTRIBUTION.md

- Tool: Codex (GPT-6.2 Sol)
- Task: Implement the follower-fetching and feed-writing SQS workers. Stream the follower index, publish bounded and retryable SQS batches, return per-record failures, and pace deterministic DynamoDB feed writes using consumed capacity. Add bundle commands and local tests for 10,000 followers, partial failures, retries, and pacing.
- Review: The new/edited DAOs and Lambdas look good

## 2026-12-07: tweeter-web-starter/tweeter-server/template.yaml, tweeter-web-starter/tweeter-server/src/service/StatusService.ts, tweeter-web-starter/tweeter-server/src/dao/DaoFactory.ts, tweeter-web-starter/tweeter-server/src/dao/FollowDao.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbUserFollowDao.ts, tweeter-web-starter/tweeter-server/src/scripts/seedDemoData.ts, tweeter-web-starter/tweeter-server/src/util/waitFor.ts (new file), tweeter-web-starter/tweeter-server/test/services.test.ts, tweeter-web-starter/tweeter-server/test/persistentApi.integration.test.ts, tweeter-web-starter/tweeter-server/API.md, tweeter-web-starter/tweeter-server/DEMO-DATA.md, tweeter-web-starter/tweeter-server/PASSOFF.md, AI-ATTRIBUTION.md

- Tool: Codex (GPT-6.2 Sol)
- Task: Wire story inserts through DynamoDB Streams, EventBridge Pipes, and both SQS workers in SAM. Keep posting synchronous through the story write, scope worker permissions, and configure retries and dead-letter queues. Update demo seeding and persistent API tests to wait for feed delivery and verify that unfollow preserves past feed items.
- Review: Looks good and works well

## 2026-12-07: tweeter-web-starter/tweeter-server/.gitignore, tweeter-web-starter/tweeter-server/DEMO-DATA.md, tweeter-web-starter/tweeter-server/package.json, tweeter-web-starter/tweeter-server/src/scripts/performanceSeedCapacity.ts (new file), tweeter-web-starter/tweeter-server/src/scripts/performanceSeedRows.ts (new file), tweeter-web-starter/tweeter-server/src/scripts/seedPerformanceData.ts (new file), tweeter-web-starter/tweeter-server/test/performanceSeed.test.ts (new file), AI-ATTRIBUTION.md

- Tool: Codex (GPT-6.2 Sol)
- Task: Add a resumable DynamoDB performance seed for one author and 10,000 followers. Save private credentials and checkpoints locally, retry unprocessed writes, verify the follower index and stored counts, and restore original capacity after temporarily raising it. Document recovery commands and test simulated interruption and capacity restoration.
- Review: I'm excited to see this in action to see if it works alright

## 2026-12-08: tweeter-web-starter/tweeter-web/src/model.network/ServerFacade.ts, tweeter-web-starter/tweeter-web/src/model.network/ClientCommunicator.ts, tweeter-web-starter/tweeter-web/src/model.service/StatusService.ts, tweeter-web-starter/tweeter-web/src/presenter/PostStatusPresenter.ts, tweeter-web-starter/tweeter-web/test/presenter/PostStatusPresenter.test.ts, tweeter-web-starter/tweeter-web/test/integration/PostStatus.integration.test.ts (new file), tweeter-web-starter/tweeter-web/package.json, tweeter-web-starter/tweeter-server/PASSOFF.md, AI-ATTRIBUTION.md

- Tool: Codex (GPT-6.2 Sol)
- Task: Add an opt-in Jest integration test that logs in through the real facade, posts through the Presenter, verifies the success toast and exact newest Story entry with ts-mockito, and waits for the follower's Feed. Allow the test to configure the API URL, remove request body logging that exposed credentials and tokens, and document the test setup.
- Review: The tests look good and work well

## 2026-12-08: tweeter-web-starter/tweeter-server/PASSOFF.md, tweeter-web-starter/tweeter-server/src/dao/aws/AwsDaoFactory.ts, tweeter-web-starter/tweeter-server/src/lambda/FeedJobLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/FeedQueue.ts, tweeter-web-starter/tweeter-server/src/lambda/FollowFetcherLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/SendFeedJobs.ts, tweeter-web-starter/tweeter-server/template.yaml, tweeter-web-starter/tweeter-server/test/feedWorkers.test.ts, AI-ATTRIBUTION.md

- Tool: Codex (GPT-6.2 Sol)
- Task: Prepare the Milestone 4B passoff runbook and deployment checks. Emit structured feed job completion logs, verify the deployed integration suites, and measure fan-out with exact feed-key checks. Tune Lambda startup and route feed writes through a single FIFO message group based on the live measurements.
- Review: This one dissappointed me a little. AI reached AWS limits because it kept trying to verify outputs and kept changing capacity levels. The 10,000 followers are there. Unfortunately further work will need to be done to fine tune the code and output.

## 2026-12-08: Milestone 4B duplication cleanup

- Files: tweeter-web-starter/tweeter-server/PASSOFF.md, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbAuthTokenDao.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbFeedDao.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbStoryDao.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/DynamoDbUserFollowDao.ts, tweeter-web-starter/tweeter-server/src/dao/dynamodb/dynamoDbOperations.ts, tweeter-web-starter/tweeter-server/src/lambda/ApiGateway.ts, tweeter-web-starter/tweeter-server/src/lambda/FeedLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/GetUserLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/IsFollowerLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/LoginLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/LogoutLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/PostStatusLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/RegisterLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/StoryLambda.ts, tweeter-web-starter/tweeter-server/src/lambda/followHandlers.ts, tweeter-web-starter/tweeter-server/src/lambda/statusPageHandler.ts, tweeter-web-starter/tweeter-server/src/service/FollowService.ts, tweeter-web-starter/tweeter-server/src/service/StatusService.ts, tweeter-web-starter/tweeter-server/src/service/UserService.ts, tweeter-web-starter/tweeter-server/src/service/validation.ts, tweeter-web-starter/tweeter-web/src/App.tsx, tweeter-web-starter/tweeter-web/src/components/authentication/AuthenticationFormLayout.tsx, tweeter-web-starter/tweeter-web/src/components/authentication/login/Login.tsx, tweeter-web-starter/tweeter-web/src/components/authentication/register/Register.tsx, tweeter-web-starter/tweeter-web/src/components/authentication/useAuthenticationForm.ts, tweeter-web-starter/tweeter-web/src/components/mainLayout/ItemScroller.tsx, tweeter-web-starter/tweeter-web/src/components/statusItem/Post.tsx, tweeter-web-starter/tweeter-web/src/components/statusItem/StatusItem.tsx, tweeter-web-starter/tweeter-web/src/components/userItem/UserItem.tsx, tweeter-web-starter/tweeter-web/src/components/userNavigation/UserLink.tsx, tweeter-web-starter/tweeter-web/src/components/userNavigation/UserNavigationHook.ts, tweeter-web-starter/tweeter-web/src/model.network/ServerFacade.ts, tweeter-web-starter/tweeter-web/src/model.service/FollowService.ts, tweeter-web-starter/tweeter-web/src/model.service/Service.ts, tweeter-web-starter/tweeter-web/src/model.service/StatusService.ts, tweeter-web-starter/tweeter-web/src/presenter/AuthenticationPresenter.ts, tweeter-web-starter/tweeter-web/src/presenter/LoginPresenter.ts, tweeter-web-starter/tweeter-web/src/presenter/PageItemPresenter.ts, tweeter-web-starter/tweeter-web/src/presenter/RegisterPresenter.ts, tweeter-web-starter/tweeter-web/src/presenter/UserNavigationPresenter.ts, AI-ATTRIBUTION.md
- Tool: Codex (GPT-6.2 Sol)
- Task: Audit the application for duplicated logic and consolidate request handling, validation, database reads and pagination, client authentication, and user rendering. Restore and verify the original DynamoDB capacity and document the warm passoff procedure.
- Review: lost of duplication removal. many minor changes. looks good.
