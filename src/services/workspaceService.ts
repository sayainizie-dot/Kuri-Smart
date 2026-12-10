export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  modifiedTime?: string;
  size?: string;
}

export interface DriveFolderItem {
  id: string;
  name: string;
  webViewLink?: string;
}

export function extractDriveFolderId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  const folderMatch = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch && folderMatch[1]) return folderMatch[1];
  const idParamMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idParamMatch && idParamMatch[1]) return idParamMatch[1];
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '');
}

async function extractGoogleApiError(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    const detail = data?.error?.message;
    if (typeof detail === 'string' && detail.trim()) {
      return `${fallback} (${res.status}): ${detail}`;
    }
  } catch {
    // Ignore non-JSON error bodies
  }
  return `${fallback} (${res.status}).`;
}

export async function ensureKuriSmartFolder(accessToken: string): Promise<string> {
  const searchParams = new URLSearchParams({
    q: "name='KuriSmart Repository' and mimeType='application/vnd.google-apps.folder' and trashed=false",
    fields: 'files(id, name)',
  });

  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?${searchParams.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!searchRes.ok) {
    throw new Error(await extractGoogleApiError(searchRes, 'Gagal memeriksa folder Google Drive'));
  }
  const searchData = await searchRes.json();
  if (searchData.files && searchData.files.length > 0) {
    return searchData.files[0].id as string;
  }

  return (await createDriveFolder(accessToken, 'KuriSmart Repository')).id;
}

export async function createDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<DriveFolderItem> {
  const payload: Record<string, unknown> = {
    name: folderName.trim() || 'Folder KuriSmart',
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    payload.parents = [parentId];
  }

  const createRes = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );
  if (!createRes.ok) {
    throw new Error(await extractGoogleApiError(createRes, `Gagal membuat folder "${folderName}" di Google Drive`));
  }
  return (await createRes.json()) as DriveFolderItem;
}

export async function ensureNamedSubfolder(
  accessToken: string,
  folderName: string
): Promise<DriveFolderItem> {
  const safeName = folderName.trim().replace(/'/g, "\\'");
  const parentId = await ensureKuriSmartFolder(accessToken);
  const searchParams = new URLSearchParams({
    q: `name='${safeName}' and '${parentId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
    fields: 'files(id, name, webViewLink)',
  });
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?${searchParams.toString()}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (searchRes.ok) {
    const data = await searchRes.json();
    if (Array.isArray(data.files) && data.files.length > 0) {
      return data.files[0] as DriveFolderItem;
    }
  }
  return createDriveFolder(accessToken, folderName.trim(), parentId);
}

export async function listDriveFolders(accessToken: string): Promise<DriveFolderItem[]> {
  const params = new URLSearchParams({
    q: "trashed=false and mimeType='application/vnd.google-apps.folder'",
    fields: 'files(id, name, webViewLink)',
    orderBy: 'modifiedTime desc',
    pageSize: '30',
  });
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(await extractGoogleApiError(res, 'Gagal memuat daftar folder Google Drive'));
  }
  const data = await res.json();
  return (data.files || []) as DriveFolderItem[];
}

export async function listDriveFiles(accessToken: string): Promise<DriveFileItem[]> {
  const params = new URLSearchParams({
    q: "trashed=false and mimeType!='application/vnd.google-apps.folder'",
    fields: 'files(id, name, mimeType, webViewLink, modifiedTime, size)',
    orderBy: 'modifiedTime desc',
    pageSize: '25',
  });

  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(await extractGoogleApiError(res, 'Gagal memuat berkas Google Drive'));
  }
  const data = await res.json();
  return (data.files || []) as DriveFileItem[];
}

export async function uploadDocumentToDrive(
  accessToken: string,
  fileName: string,
  contentText: string,
  folderId?: string
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: fileName,
    mimeType: 'text/plain',
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const boundary = 'kurismart_boundary_7f9a2b';
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: text/plain; charset=UTF-8\r\n\r\n` +
    `${contentText}\r\n` +
    `--${boundary}--`;

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );
  if (!res.ok) {
    throw new Error(await extractGoogleApiError(res, 'Gagal mengunggah dokumen ke Google Drive'));
  }
  return (await res.json()) as DriveFileItem;
}

export async function uploadBinaryFileToDrive(
  accessToken: string,
  file: File,
  targetFileName?: string,
  folderId?: string
): Promise<DriveFileItem> {
  const metadata: Record<string, unknown> = {
    name: targetFileName || file.name,
    mimeType: file.type || 'application/octet-stream',
  };
  if (folderId) {
    metadata.parents = [folderId];
  }

  const formData = new FormData();
  formData.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  formData.append('file', file);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink,modifiedTime,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    }
  );
  if (!res.ok) {
    throw new Error(await extractGoogleApiError(res, `Gagal mengunggah berkas "${file.name}" ke Google Drive`));
  }
  return (await res.json()) as DriveFileItem;
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(await extractGoogleApiError(res, 'Gagal menghapus berkas dari Google Drive'));
  }
}

export async function createSpreadsheetReport(
  accessToken: string,
  spreadsheetTitle: string,
  sheetTabTitle: string,
  headers: string[],
  rows: (string | number)[][]
): Promise<{ spreadsheetId: string; spreadsheetUrl: string }> {
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title: spreadsheetTitle },
      sheets: [{ properties: { title: sheetTabTitle } }],
    }),
  });

  if (!createRes.ok) {
    throw new Error(await extractGoogleApiError(createRes, 'Gagal membuat Google Spreadsheet'));
  }

  const created = await createRes.json();
  const spreadsheetId = created.spreadsheetId as string;
  const spreadsheetUrl = created.spreadsheetUrl as string;

  const actualSheetTitle: string =
    created.sheets?.[0]?.properties?.title || sheetTabTitle;

  const values = [headers, ...rows.map((r) => r.map((cell) => String(cell ?? '')))];
  const encodedRange = encodeURIComponent(`${actualSheetTitle}!A1`);

  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodedRange}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values }),
    }
  );

  if (!updateRes.ok) {
    throw new Error(await extractGoogleApiError(updateRes, 'Spreadsheet dibuat, tetapi gagal mengisi baris data'));
  }

  return { spreadsheetId, spreadsheetUrl };
}
