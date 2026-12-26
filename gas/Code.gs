/**
 * SD76 Teacher Aesthetic Skill Studio — Google Apps Script Backend
 *
 * Deployment settings for sd76.ab.ca:
 *   - Execute as: User accessing the web app (USER_ACCESSING)
 *   - Who has access: Anyone within sd76.ab.ca (DOMAIN)
 *
 * Gemini integration uses BYOK (Bring Your Own Key): each teacher supplies
 * their own Gemini API key per request/session; no key is stored server-side.
 */

const ROOT_FOLDER_NAME = 'Teacher Aesthetic Skills';
const GEMINI_MODEL = 'gemini-2.5-flash';

/**
 * Serves the Studio Web App.
 */
function doGet() {
  const template = HtmlService.createTemplateFromFile('Index');
  return template
    .evaluate()
    .setTitle('SD76 Teacher Aesthetic Skill Studio')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Template helper to inline HTML/CSS/JS partials.
 * @param {string} filename
 * @return {string}
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Returns basic context for the authenticated domain user.
 * @return {{ email: string, displayName: string, domain: string, isAppsScript: boolean }}
 */
function getUserContext() {
  let email = '';
  try {
    email = Session.getActiveUser().getEmail() || '';
  } catch (err) {
    email = '';
  }

  let displayName = 'Teacher';
  let domain = 'sd76.ab.ca';

  if (email && email.indexOf('@') > 0) {
    const parts = email.split('@');
    domain = parts[1];
    displayName = parts[0]
      .split(/[._-]+/)
      .filter(Boolean)
      .map(function (segment) {
        return segment.charAt(0).toUpperCase() + segment.slice(1);
      })
      .join(' ');
  }

  return {
    email: email,
    displayName: displayName,
    domain: domain,
    isAppsScript: true,
  };
}

/**
 * Sanitizes a skill slug into lowercase kebab-case.
 * @param {string} raw
 * @return {string}
 */
function sanitizeSlugServer_(raw) {
  const cleaned = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned || 'classroom-aesthetic';
}

/**
 * Gets or creates the root "Teacher Aesthetic Skills" folder in the user's Drive.
 * @return {GoogleAppsScript.Drive.Folder}
 */
function getOrCreateRootFolder_() {
  const iter = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
  if (iter.hasNext()) {
    return iter.next();
  }
  return DriveApp.createFolder(ROOT_FOLDER_NAME);
}

/**
 * Gets or creates a child folder inside a parent Drive folder.
 * @param {GoogleAppsScript.Drive.Folder} parent
 * @param {string} name
 * @return {GoogleAppsScript.Drive.Folder}
 */
function getOrCreateChildFolder_(parent, name) {
  const iter = parent.getFoldersByName(name);
  if (iter.hasNext()) {
    return iter.next();
  }
  return parent.createFolder(name);
}

/**
 * Creates or updates a text file inside a Drive folder.
 * @param {GoogleAppsScript.Drive.Folder} folder
 * @param {string} fileName
 * @param {string} content
 * @param {string} mimeType
 * @return {GoogleAppsScript.Drive.File}
 */
function upsertTextFile_(folder, fileName, content, mimeType) {
  const iter = folder.getFilesByName(fileName);
  if (iter.hasNext()) {
    const existing = iter.next();
    existing.setContent(content);
    return existing;
  }
  return folder.createFile(fileName, content, mimeType);
}

/**
 * Saves the generated SKILL.md and aesthetic-profile.json into the teacher's Google Drive.
 * @param {{ skillSlug: string, skillMarkdown: string, profileJson: string }} payload
 * @return {{ folderUrl: string, skillFileUrl: string, skillSlug: string, updatedAt: string }}
 */
function saveSkillToDrive(payload) {
  if (!payload || !payload.skillMarkdown) {
    throw new Error('Missing skillMarkdown in payload.');
  }

  const slug = sanitizeSlugServer_(payload.skillSlug);
  const rootFolder = getOrCreateRootFolder_();
  const skillFolder = getOrCreateChildFolder_(rootFolder, slug);

  const skillFile = upsertTextFile_(
    skillFolder,
    'SKILL.md',
    String(payload.skillMarkdown),
    'text/markdown'
  );

  if (payload.profileJson) {
    upsertTextFile_(
      skillFolder,
      'aesthetic-profile.json',
      String(payload.profileJson),
      'application/json'
    );
  }

  return {
    folderUrl: skillFolder.getUrl(),
    skillFileUrl: skillFile.getUrl(),
    skillSlug: slug,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Lists previously saved aesthetic skills from the teacher's Google Drive.
 * @return {Array<{ skillSlug: string, skillName: string, updatedAt: string, folderUrl: string, profile: Object }>}
 */
function listSavedSkills() {
  const rootIter = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
  if (!rootIter.hasNext()) {
    return [];
  }

  const rootFolder = rootIter.next();
  const subFolders = rootFolder.getFolders();
  const results = [];

  while (subFolders.hasNext()) {
    const folder = subFolders.next();
    const profileFiles = folder.getFilesByName('aesthetic-profile.json');
    if (!profileFiles.hasNext()) {
      continue;
    }

    const file = profileFiles.next();
    try {
      const parsed = JSON.parse(file.getBlob().getDataAsString());
      results.push({
        skillSlug: folder.getName(),
        skillName: (parsed.meta && parsed.meta.skillName) || folder.getName(),
        updatedAt: file.getLastUpdated().toISOString(),
        folderUrl: folder.getUrl(),
        profile: parsed,
      });
    } catch (err) {
      // Skip malformed profile JSON files
    }
  }

  results.sort(function (a, b) {
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return results;
}

/**
 * BYOK Gemini API sample analyzer: extracts aesthetic tokens from a teacher's
 * uploaded screenshot/photo of a worksheet, whiteboard slide, or website.
 * The API key is sent in the request header and never logged or stored.
 *
 * @param {{ imageBase64: string, mimeType: string, artifactHint: string, apiKey: string }} payload
 * @return {{ extracted: Object, rationale: string }}
 */
function analyzeSampleWithGemini(payload) {
  if (!payload || !payload.apiKey || !String(payload.apiKey).trim()) {
    throw new Error('Please enter your Gemini API key (BYOK) to analyze a sample image.');
  }
  if (!payload.imageBase64 || !payload.mimeType) {
    throw new Error('Please upload a PNG, JPEG, or WebP sample image first.');
  }

  const allowedMimeTypes = ['image/png', 'image/jpeg', 'image/webp'];
  if (allowedMimeTypes.indexOf(payload.mimeType) === -1) {
    throw new Error('Unsupported image format. Please use PNG, JPEG, or WebP.');
  }

  const apiKey = String(payload.apiKey).trim();
  const artifactHint = String(payload.artifactHint || 'classroom material').slice(0, 60);

  const prompt = [
    'You are an expert K-12 instructional designer and visual systems specialist.',
    'Analyze this uploaded classroom sample (' + artifactHint + ') and extract its visual aesthetic into strict JSON.',
    'Return ONLY a valid JSON object matching this exact structure (no markdown fences):',
    '{',
    '  "rationale": "2-sentence summary of the visual style you observed",',
    '  "archetype": "one of: calm-minimal | warm-approachable | playful-illustrated | editorial-academic | bold-high-contrast | nature-organic",',
    '  "palette": {',
    '    "primary": "#RRGGBB",',
    '    "secondary": "#RRGGBB",',
    '    "accent": "#RRGGBB",',
    '    "background": "#RRGGBB",',
    '    "surface": "#RRGGBB",',
    '    "text": "#RRGGBB",',
    '    "mutedText": "#RRGGBB"',
    '  },',
    '  "fontPairing": "one of: friendly-sans | clean-stem | editorial-serif | accessible-lexend | playful-display | swiss-minimal",',
    '  "cornerRadius": 0 to 20 integer,',
    '  "borderStyle": "one of: none | hairline | crisp | dashed",',
    '  "elevation": "one of: flat | subtle | offset",',
    '  "density": "one of: compact | balanced | airy",',
    '  "slidePolarity": "one of: light | dark | warm",',
    '  "formality": 1 to 5 integer,',
    '  "visualEnergy": 1 to 5 integer',
    '}',
    'Ensure text on background and text on surface have strong readability (high contrast).',
  ].join('\n');

  const endpoint =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    GEMINI_MODEL +
    ':generateContent';

  const requestBody = {
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inline_data: {
              mime_type: payload.mimeType,
              data: payload.imageBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  };

  const response = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      'x-goog-api-key': apiKey,
    },
    payload: JSON.stringify(requestBody),
    muteHttpExceptions: true,
  });

  const statusCode = response.getResponseCode();
  const bodyText = response.getContentText();

  if (statusCode < 200 || statusCode >= 300) {
    let message = 'Gemini API returned HTTP ' + statusCode + '.';
    try {
      const errJson = JSON.parse(bodyText);
      if (errJson.error && errJson.error.message) {
        message = errJson.error.message;
      }
    } catch (e) {
      // keep default message
    }
    throw new Error(message);
  }

  const parsedResponse = JSON.parse(bodyText);
  const candidateText =
    parsedResponse &&
    parsedResponse.candidates &&
    parsedResponse.candidates[0] &&
    parsedResponse.candidates[0].content &&
    parsedResponse.candidates[0].content.parts &&
    parsedResponse.candidates[0].content.parts[0] &&
    parsedResponse.candidates[0].content.parts[0].text;

  if (!candidateText) {
    throw new Error('Gemini returned an empty response. Please try another image.');
  }

  const cleanedText = candidateText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const extracted = JSON.parse(cleanedText);
  return {
    extracted: extracted,
    rationale: extracted.rationale || 'Aesthetic tokens extracted from your sample image.',
  };
}
