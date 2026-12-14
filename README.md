# Internship Board

A simple internship board where students can search for opportunities, save jobs they are interested in, remove saved jobs and undo their most recent removal.

The main goal was to build something reliable and easy to use without introducing unnecessary complexity.

## Features

- Search internships by title, company or location.
- Save jobs and view them in a separate section.
- Remove saved jobs and undo the most recent removal.
- Retain saved jobs after refreshing the page or restarting the server.
- Prevent duplicate saves.
- Display saved jobs in newest-first order.
- Handle invalid requests and overlapping save operations.
- Support desktop and mobile layouts.

## How to run

Requirements: Node.js 20 or newer.

No external dependencies or database setup are required.

Start the application:

```bash
npm start
```

Open `http://localhost:3000` in your browser.

Run the automated tests:

```bash
npm test
```

## Technical approach

I chose vanilla JavaScript, HTML, CSS and Node.js because the requirements were straightforward. A frontend framework or external database would have added complexity that was not necessary for this particular application.

The application is divided into three main parts:

- **Frontend:** Handles search, user interactions, rendering and feedback.
- **Backend:** Provides API endpoints for searching, saving and removing jobs.
- **Storage:** Uses JSON files for the job catalogue and saved job IDs.

Keeping these responsibilities separate makes the code easier to understand, test and modify.

## Design decisions

### Store IDs instead of complete job records

The saved-jobs file stores only job IDs rather than duplicating the complete job information.

This keeps the stored data small and avoids inconsistencies. For example, if a stipend changes in the original job catalogue, the saved section displays the updated information automatically.

### Prevent duplicate saves

Saved IDs are managed using a JavaScript `Set`. Saving the same job multiple times does not create duplicate entries.

Repeated save and remove requests are also handled consistently by the API.

### Handle simultaneous requests

File-based storage can introduce problems when multiple requests attempt to update the same file.

To address this, storage updates are queued so that each read-modify-write operation completes before the next one begins. The updated data is written to a temporary file and then renamed, reducing the risk of exposing partially written data.

This approach is suitable for a single server process.

### Keep search and saved jobs independent

Searching for internships should not change the saved list. A student can search for remote opportunities while keeping previously saved internships from other locations.

### Provide undo instead of confirmation dialogs

Removing a saved job is a reversible action. An Undo option allows students to recover an accidentally removed job without interrupting every removal with a confirmation dialog.

Undo remains available until the next successful save, removal or page reload.

### Maintain predictable ordering

Saved jobs appear in newest-first order. Saving an already saved job does not change its position. Removing and restoring a job counts as a new save.

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/jobs?q=remote` | Search internships |
| GET | `/api/saved` | Retrieve saved internships |
| POST | `/api/saved` | Save an internship |
| DELETE | `/api/saved/:id` | Remove an internship |

The API handles malformed JSON, missing or invalid job IDs, unknown jobs and oversized request bodies using appropriate HTTP status codes.

## Testing

The project includes 13 automated tests using Node.js's built-in test runner.

The tests cover:

- Loading the job catalogue.
- Case-insensitive search.
- Unknown job IDs.
- Saving and removing jobs.
- Duplicate save prevention.
- Saved-job ordering.
- Persistence across server restarts.
- Restoring a removed job through the API.
- Invalid and oversized requests.
- Concurrent save operations.
- Storage consistency.
- Recovery after a failed storage update.

API integration tests use temporary storage files and independent HTTP servers so they do not modify the application's actual saved data.

### Manual verification steps

1. Save the Frontend Developer Intern position in Pune.
2. Search for `remote`.
3. Confirm that four matching internships appear and the Pune internship remains saved.
4. Remove the saved internship.
5. Select Undo.
6. Refresh the page and confirm that the internship appears exactly once in the saved list.

The automated tests primarily cover backend behaviour. Browser interactions can be verified using the steps above.

## Limitations and future improvements

The current implementation uses a single shared saved-jobs list and is designed to run within one server process.

For a production application, I would introduce individual user accounts and database-backed storage so each student has a private saved list.

I would also add automated browser tests to cover the complete search, save, remove and undo workflow.

I deliberately kept these additions outside the current implementation to maintain a manageable scope.

## Tool usage and contribution

I used OpenAI Codex to assist with implementing the API, JSON-based storage, frontend interactions and automated tests.

My design contribution included choosing newest-first ordering and defining how repeated saves and restored jobs should behave.

The implementation prioritises simplicity, predictable behaviour and testability rather than adding features that are not necessary for the task.

## Data and privacy

The application uses eight fictional internship listings. No real student records, personal contact details or sensitive personal information are included in the application data.
