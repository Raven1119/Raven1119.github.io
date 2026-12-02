---
title: Writing a first field note
layout: translation
translation_of: start-here
summary: A writing and formatting example for this site, covering questions, observations, code and publication.
---

This is the site's starter note. It illustrates a way to organise a question, the work involved and the observations that follow.

## Begin with a question

What are you trying to understand? Which details still need verification? What would you examine next? Separating questions, process and observations makes it easier to revisit the reasoning later.

> Keep the context in which a question arose, including the parts that remain open.

## Leave a reusable record

1. Explain the question and its background.
2. Record the materials and steps.
3. Describe observations and limits.
4. Identify what needs checking next.

### Writing in Markdown

Set the title, date, categories, tags and summary in the front matter, then write the body of the note.

```yaml
title: My first field note
categories:
  - Field notes
tags:
  - Workflow
summary: A short description of the question.
```

## Preview before publishing

```bash
npm ci
npm run dev
```

| Content | File |
| --- | --- |
| Articles | source/_posts/ |
| Personal profile | source/_data/profile.yml |
| Project links | source/_data/projects.yml |

Build the site and check the links before publishing. Headings, images, code and the table of contents can then be reviewed in the local preview.
