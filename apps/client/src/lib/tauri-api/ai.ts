import { transport } from '../transport';

/** Writes a file on an extension's behalf (the extension API's `files.write`). */
export const agentWriteFileWithPermission = async (
  filePath: string,
  content: string,
  permissionGranted: boolean,
): Promise<void> =>
  await transport('agent_write_file_with_permission', {
    filePath,
    content,
    permissionGranted,
  });
