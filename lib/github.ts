import { Octokit } from '@octokit/rest';

export class GitHubService {
  private octokit: Octokit;

  constructor(token: string) {
    this.octokit = new Octokit({ auth: token });
  }

  async getUser() {
    const { data } = await this.octokit.rest.users.getAuthenticated();
    return data;
  }

  async getRepos() {
    const { data } = await this.octokit.rest.repos.listForAuthenticatedUser({
      sort: 'updated',
      per_page: 100,
    });
    return data;
  }

  async getRepoContents(owner: string, repo: string, path: string = '', ref?: string) {
    const { data } = await this.octokit.rest.repos.getContent({
      owner,
      repo,
      path,
      ref,
      headers: {
        'If-None-Match': '' // Bust cache to ensure we get fresh data after mutations
      }
    });
    return data;
  }

  async getBranch(owner: string, repo: string, branch: string) {
    const { data } = await this.octokit.rest.repos.getBranch({
      owner,
      repo,
      branch,
    });
    return data;
  }

  async deleteFile(owner: string, repo: string, path: string, message: string, sha: string, branch: string) {
    await this.octokit.rest.repos.deleteFile({
      owner,
      repo,
      path,
      message,
      sha,
      branch,
    });
  }

  async deleteFolder(owner: string, repo: string, path: string, message: string, branch: string) {
    let updateRetries = 5;
    let lastError: any;

    while (updateRetries > 0) {
      try {
        let commitSha: string;
        let treeSha: string;

        try {
          // 1. Get current commit
          const { data: refData } = await this.octokit.rest.git.getRef({
            owner,
            repo,
            ref: `heads/${branch}`,
          });
          commitSha = refData.object.sha;

          // 2. Get the commit
          const { data: commitData } = await this.octokit.rest.git.getCommit({
            owner,
            repo,
            commit_sha: commitSha,
          });
          treeSha = commitData.tree.sha;
        } catch (err: any) {
          if (err.status === 404) {
            // Branch or repo doesn't exist or is empty, nothing to delete
            return;
          }
          throw err;
        }

        // 3. Get the full tree
        const { data: treeData } = await this.octokit.rest.git.getTree({
          owner,
          repo,
          tree_sha: treeSha,
          recursive: '1',
        });

        // 4. Find all files (blobs) inside the folder
        const filesToDelete = treeData.tree.filter(
          (item) => item.type === 'blob' && (item.path === path || item.path?.startsWith(path + '/'))
        );

        if (filesToDelete.length === 0) return;

        // 5. Create new tree with sha: null for these files to delete them
        const newTree = filesToDelete.map((item) => ({
          path: item.path as string,
          mode: item.mode as any,
          type: item.type as any,
          sha: null as any,
        }));

        // 6. Create new tree
        const { data: newTreeData } = await this.octokit.rest.git.createTree({
          owner,
          repo,
          base_tree: treeSha,
          tree: newTree,
        });

        // 7. Create commit
        const { data: newCommitData } = await this.octokit.rest.git.createCommit({
          owner,
          repo,
          message,
          tree: newTreeData.sha,
          parents: [commitSha],
        });

        // 8. Update ref
        let refRetries = 3;
        while (refRetries > 0) {
          try {
            await this.octokit.rest.git.updateRef({
              owner,
              repo,
              ref: `heads/${branch}`,
              sha: newCommitData.sha,
              force: true,
            });
            return; // Success
          } catch (refErr: any) {
            if (refErr.status !== 422 || refRetries === 1) throw refErr;
            refRetries--;
            await new Promise(r => setTimeout(r, 1000));
          }
        }
      } catch (err: any) {
        lastError = err;
        updateRetries--;
        // 422 Unprocessable Entity can happen if the branch was moved by a concurrent push or object not replicated yet
        // 404 Not Found can happen due to internal replication lag of trees/commits
        // 409 Conflict can happen in some Git edge cases
        if (![422, 404, 409].includes(err.status) || updateRetries === 0) {
          throw err;
        }
        // Small random backoff
        await new Promise(r => setTimeout(r, Math.random() * 1000 + 1000));
      }
    }
    throw lastError;
  }

  async uploadFiles(
    owner: string,
    repo: string,
    branch: string,
    files: { path: string; content: string; encoding: 'utf-8' | 'base64' }[],
    message: string,
    onProgress?: (current: number, total: number) => void
  ) {
    // Fast push multiple files

    // 1. Create blobs for all files FIRST (this can be slow)
    const tree = [];
    let current = 0;
    for (const file of files) {
      let blobData;
      let retries = 3;
      while (retries > 0) {
        try {
          let finalContent = file.content || '';
          let finalEncoding = file.encoding;
          
          // Clean base64 content to prevent payload errors, and handle empty files properly
          if (finalEncoding === 'base64') {
            finalContent = finalContent.replace(/\s+/g, '');
          }
          if (finalContent === '') {
            finalEncoding = 'utf-8';
          }

          const { data } = await this.octokit.rest.git.createBlob({
            owner,
            repo,
            content: finalContent,
            encoding: finalEncoding,
          });
          blobData = data;
          break;
        } catch (error: any) {
          retries--;
          // Retry on 500 (Internal Server Error) or 502 (Bad Gateway) or 403 (Rate limit)
          if (retries === 0 || (error.status !== 500 && error.status !== 502 && error.status !== 403)) {
            throw new Error(`Failed to upload ${file.path}: ${error.message || 'Unknown error'} (Status: ${error.status}). This file might be too large or have invalid content for GitHub's API.`);
          }
          // Exponential backoff
          await new Promise(r => setTimeout(r, (4 - retries) * 1000));
        }
      }

      if (!blobData) {
         throw new Error(`Failed to create blob for ${file.path}`);
      }

      tree.push({
        path: file.path,
        mode: '100644' as const,
        type: 'blob' as const,
        sha: blobData.sha,
      });
      current++;
      if (onProgress) onProgress(current, files.length);
    }

    // 2. Get CURRENT commit and apply changes (retry loop for concurrent pushes)
    let updateRetries = 5;
    let lastError: any;

    while (updateRetries > 0) {
      try {
        let commitSha: string | null = null;
        let treeSha: string | null = null;
        let isNewBranch = false;

        try {
          const { data: refData } = await this.octokit.rest.git.getRef({
            owner,
            repo,
            ref: `heads/${branch}`,
          });
          commitSha = refData.object.sha;

          const { data: commitData } = await this.octokit.rest.git.getCommit({
            owner,
            repo,
            commit_sha: commitSha,
          });
          treeSha = commitData.tree.sha;
        } catch (refErr: any) {
          // If the branch/ref does not exist, treat it as a new branch (e.g. empty repository)
          if (refErr.status === 404) {
            isNewBranch = true;
          } else {
            throw refErr;
          }
        }

        // Create the tree
        const { data: newTreeData } = await this.octokit.rest.git.createTree({
          owner,
          repo,
          base_tree: treeSha || undefined,
          tree,
        });

        // Create the commit
        const { data: newCommitData } = await this.octokit.rest.git.createCommit({
          owner,
          repo,
          message,
          tree: newTreeData.sha,
          parents: commitSha ? [commitSha] : undefined,
        });

        if (isNewBranch) {
          // Create the ref for empty repository/new branch
          await this.octokit.rest.git.createRef({
            owner,
            repo,
            ref: `refs/heads/${branch}`,
            sha: newCommitData.sha,
          });
        } else {
          // Update the ref
          let updateRefRetries = 3;
          while (updateRefRetries > 0) {
            try {
              await this.octokit.rest.git.updateRef({
                owner,
                repo,
                ref: `heads/${branch}`,
                sha: newCommitData.sha,
                force: true,
              });
              return; // Success
            } catch (refErr: any) {
              if (refErr.status !== 422 || updateRefRetries === 1) throw refErr;
              updateRefRetries--;
              await new Promise(r => setTimeout(r, 1000));
            }
          }
        }
        return; // Success
      } catch (err: any) {
        lastError = err;
        updateRetries--;
        // 422 Unprocessable Entity can happen if the branch was moved by a concurrent push or object not replicated yet
        // 404 Not Found can happen due to internal replication lag of trees/commits
        // 409 Conflict can happen in some Git edge cases
        if (![422, 404, 409].includes(err.status) || updateRetries === 0) {
          throw err;
        }
        // Small random backoff
        await new Promise(r => setTimeout(r, Math.random() * 1000 + 1000));
      }
    }
    
    throw lastError;
  }
}
