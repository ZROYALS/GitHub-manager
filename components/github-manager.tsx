'use client';

import { useState, useEffect, useRef } from 'react';
import { GitHubService } from '@/lib/github';
import {
  Folder,
  File,
  ArrowLeft,
  LogOut,
  Upload,
  Trash2,
  Plus,
  RefreshCw,
  FileArchive,
  CheckCircle2,
  AlertCircle,
  Key,
  ShieldCheck,
  HelpCircle,
  Copy,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Check,
  Sun,
  Moon,
  Code2,
  FileCode,
  FilePlus,
  Save,
  Search,
  Sparkles,
  Eye,
  X,
  WrapText,
  AlignLeft,
  Wand2,
  Terminal,
} from 'lucide-react';
import JSZip from 'jszip';

// Helper to detect language, colors, and capabilities from file extension
function getLanguageInfo(filename: string) {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  switch (ext) {
    case 'kt':
    case 'kts':
      return { name: 'Kotlin', color: 'bg-purple-600 text-white dark:bg-purple-500', badge: 'KT', isCode: true };
    case 'java':
      return { name: 'Java', color: 'bg-orange-600 text-white dark:bg-orange-500', badge: 'JAVA', isCode: true };
    case 'json':
      return { name: 'JSON', color: 'bg-amber-500 text-zinc-950 font-bold', badge: '{}', isCode: true, canFormat: true };
    case 'ts':
    case 'tsx':
      return { name: 'TypeScript', color: 'bg-blue-600 text-white dark:bg-blue-500', badge: 'TS', isCode: true };
    case 'js':
    case 'jsx':
    case 'mjs':
    case 'cjs':
      return { name: 'JavaScript', color: 'bg-yellow-400 text-zinc-950 font-bold', badge: 'JS', isCode: true };
    case 'py':
      return { name: 'Python', color: 'bg-emerald-600 text-white dark:bg-emerald-500', badge: 'PY', isCode: true };
    case 'md':
    case 'markdown':
      return { name: 'Markdown', color: 'bg-zinc-700 text-white dark:bg-zinc-600', badge: 'MD', isCode: true };
    case 'css':
    case 'scss':
    case 'sass':
    case 'less':
      return { name: 'CSS', color: 'bg-cyan-600 text-white dark:bg-cyan-500', badge: 'CSS', isCode: true };
    case 'html':
    case 'htm':
      return { name: 'HTML', color: 'bg-red-500 text-white dark:bg-red-600', badge: 'HTML', isCode: true };
    case 'xml':
    case 'gradle':
      return { name: 'XML / Gradle', color: 'bg-teal-600 text-white dark:bg-teal-500', badge: 'XML', isCode: true };
    case 'yml':
    case 'yaml':
      return { name: 'YAML', color: 'bg-indigo-600 text-white dark:bg-indigo-500', badge: 'YML', isCode: true };
    case 'c':
    case 'cpp':
    case 'h':
    case 'hpp':
      return { name: 'C / C++', color: 'bg-sky-700 text-white dark:bg-sky-600', badge: 'C++', isCode: true };
    case 'rs':
      return { name: 'Rust', color: 'bg-amber-800 text-white dark:bg-amber-700', badge: 'RS', isCode: true };
    case 'go':
      return { name: 'Go', color: 'bg-cyan-500 text-zinc-950 font-bold', badge: 'GO', isCode: true };
    case 'sh':
    case 'bash':
      return { name: 'Shell Script', color: 'bg-lime-700 text-white dark:bg-lime-600', badge: 'SH', isCode: true };
    case 'png':
    case 'jpg':
    case 'jpeg':
    case 'gif':
    case 'svg':
    case 'webp':
    case 'ico':
      return { name: 'Image', color: 'bg-rose-500 text-white dark:bg-rose-600', badge: 'IMG', isImage: true };
    default:
      return { name: 'Text', color: 'bg-zinc-500 text-white dark:bg-zinc-600', badge: 'TXT', isCode: true };
  }
}

// Helper to decode UTF-8 safely from Base64
function decodeBase64ToUtf8(base64Str: string): string {
  try {
    const cleanBase64 = base64Str.replace(/\s+/g, '');
    const binary = atob(cleanBase64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch (e) {
    try {
      return atob(base64Str.replace(/\s+/g, ''));
    } catch {
      return base64Str;
    }
  }
}

export function GitHubManager() {
  const [token, setToken] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [repos, setRepos] = useState<any[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<any>(null);
  const [currentPath, setCurrentPath] = useState<string>('');
  const [contents, setContents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [itemToDelete, setItemToDelete] = useState<any>(null);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);

  // Dark Mode
  const [darkMode, setDarkMode] = useState<boolean>(false);

  // OAuth specific states
  const [loginTab, setLoginTab] = useState<'oauth' | 'pat'>('oauth');
  const [isOauthConfigured, setIsOauthConfigured] = useState<boolean | null>(null);
  const [showOauthGuide, setShowOauthGuide] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [currentCallbackUrl, setCurrentCallbackUrl] = useState('');

  // Codespace Editor state
  const [editingFile, setEditingFile] = useState<{
    name: string;
    path: string;
    content: string;
    initialContent: string;
    sha?: string;
    downloadUrl?: string;
    isNew?: boolean;
  } | null>(null);

  const [isSavingFile, setIsSavingFile] = useState(false);
  const [fileCommitMessage, setFileCommitMessage] = useState('');
  const [codeSearchQuery, setCodeSearchQuery] = useState('');
  const [showCodeSearch, setShowCodeSearch] = useState(false);
  const [wordWrap, setWordWrap] = useState(true);
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [codeFormatNotice, setCodeFormatNotice] = useState<string | null>(null);
  const [isNewFileInputModalOpen, setIsNewFileInputModalOpen] = useState(false);
  const [newFileNameInput, setNewFileNameInput] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const codeTextareaRef = useRef<HTMLTextAreaElement>(null);

  // Theme Initializer
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    const isDark = savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches);
    setDarkMode(isDark);
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
  }, []);

  const toggleDarkMode = () => {
    const nextMode = !darkMode;
    setDarkMode(nextMode);
    localStorage.setItem('theme', nextMode ? 'dark' : 'light');
    if (nextMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
  };

  useEffect(() => {
    // Determine the current callback URL for instructions
    if (typeof window !== 'undefined') {
      setCurrentCallbackUrl(`${window.location.origin}/api/auth/github/callback`);
    }

    // Check OAuth server configuration status
    fetch('/api/auth/github/status')
      .then((res) => res.json())
      .then((data) => {
        setIsOauthConfigured(Boolean(data.configured));
      })
      .catch(() => {
        setIsOauthConfigured(false);
      });

    // Listen for OAuth postMessage response from popup window
    const handleMessage = async (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost') && origin !== window.location.origin) {
        return;
      }
      if (event.data?.type === 'GITHUB_AUTH_SUCCESS' && event.data?.token) {
        const authToken = event.data.token;
        setToken(authToken);
        setLoading(true);
        setError(null);
        try {
          const github = new GitHubService(authToken);
          const userData = await github.getUser();
          setUser(userData);
          setIsLoggedIn(true);
          localStorage.setItem('github_token', authToken);
          const reposData = await github.getRepos();
          setRepos(reposData);
          setSuccess('Successfully signed in with GitHub!');
        } catch (err: any) {
          setError(err.message || 'Failed to login with token from OAuth');
          setIsLoggedIn(false);
        } finally {
          setLoading(false);
        }
      } else if (event.data?.type === 'GITHUB_AUTH_ERROR') {
        setError(event.data?.error || 'GitHub OAuth authentication failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    const savedToken = localStorage.getItem('github_token');
    if (savedToken) {
      setToken(savedToken);
      const login = async () => {
        setLoading(true);
        setError(null);
        try {
          const github = new GitHubService(savedToken);
          const userData = await github.getUser();
          setUser(userData);
          setIsLoggedIn(true);
          
          const reposData = await github.getRepos();
          setRepos(reposData);
        } catch (err: any) {
          setError(err.message || 'Failed to login');
          localStorage.removeItem('github_token');
          setIsLoggedIn(false);
        } finally {
          setLoading(false);
        }
      };
      login();
    }
  }, []);

  const handleLogin = async (t: string = token) => {
    setLoading(true);
    setError(null);
    try {
      const github = new GitHubService(t);
      const userData = await github.getUser();
      setUser(userData);
      setIsLoggedIn(true);
      localStorage.setItem('github_token', t);
      
      const reposData = await github.getRepos();
      setRepos(reposData);
    } catch (err: any) {
      setError(err.message || 'Failed to login');
      localStorage.removeItem('github_token');
      setIsLoggedIn(false);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('github_token');
    setToken('');
    setIsLoggedIn(false);
    setUser(null);
    setRepos([]);
    setSelectedRepo(null);
    setCurrentPath('');
    setContents([]);
    setEditingFile(null);
  };

  const loadContents = async (repo: any, path: string = '') => {
    if (repo.name !== selectedRepo?.name || path !== currentPath) {
      setContents([]);
    }
    setLoading(true);
    setError(null);
    try {
      const github = new GitHubService(token);
      const data = await github.getRepoContents(repo.owner.login, repo.name, path, repo.default_branch);
      setContents(Array.isArray(data) ? data : [data]);
      setSelectedRepo(repo);
      setCurrentPath(path);
    } catch (err: any) {
      if (err.status === 404) {
        setContents([]);
        setSelectedRepo(repo);
        setCurrentPath(path);
      } else {
        setError(err.message || 'Failed to load contents');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    if (selectedRepo) {
      await loadContents(selectedRepo, currentPath);
    } else if (isLoggedIn) {
      setLoading(true);
      try {
        const github = new GitHubService(token);
        const reposData = await github.getRepos();
        setRepos(reposData);
      } catch (err: any) {
        setError(err.message || 'Failed to refresh repositories');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleBack = () => {
    if (currentPath === '') {
      setSelectedRepo(null);
      setContents([]);
    } else {
      const newPath = currentPath.split('/').slice(0, -1).join('/');
      loadContents(selectedRepo, newPath);
    }
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    
    setLoading(true);
    setError(null);
    try {
      const github = new GitHubService(token);
      if (itemToDelete.type === 'dir') {
        await github.deleteFolder(selectedRepo.owner.login, selectedRepo.name, itemToDelete.path, `Delete folder ${itemToDelete.name}`, selectedRepo.default_branch);
      } else {
        await github.deleteFile(selectedRepo.owner.login, selectedRepo.name, itemToDelete.path, `Delete file ${itemToDelete.name}`, itemToDelete.sha, selectedRepo.default_branch);
      }
      
      setContents(prev => prev.filter(item => item.sha !== itemToDelete.sha));
      setSuccess(`Deleted ${itemToDelete.name} successfully`);
      await loadContents(selectedRepo, currentPath);
    } catch (err: any) {
      setError(err.message || 'Failed to delete');
    } finally {
      setLoading(false);
      setItemToDelete(null);
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const handleDelete = (item: any) => {
    setItemToDelete(item);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setLoading(true);
    setError(null);
    setUploadProgress('Preparing files...');
    try {
      const github = new GitHubService(token);
      const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

      const filesToUpload = await Promise.all(
        Array.from(files).map(async (file) => {
          if (file.size > MAX_FILE_SIZE) {
            throw new Error(`File ${file.name} is too large. Maximum size per file is 25MB.`);
          }

          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const res = reader.result as string;
              resolve(res.includes(',') ? res.split(',')[1] : res);
            };
            reader.onerror = () => reject(new Error(`Failed to read file ${file.name}`));
            reader.readAsDataURL(file);
          });

          return {
            path: currentPath ? `${currentPath}/${file.name}` : file.name,
            content: base64,
            encoding: 'base64' as const,
          };
        })
      );

      await github.uploadFiles(
        selectedRepo.owner.login,
        selectedRepo.name,
        selectedRepo.default_branch,
        filesToUpload,
        `Upload ${files.length} file(s) via Mobile Manager`,
        (current, total) => setUploadProgress(`Uploading ${current}/${total} files...`)
      );

      setSuccess('Files uploaded successfully!');
      await loadContents(selectedRepo, currentPath);
    } catch (err: any) {
      setError(err.message || 'Failed to upload files');
    } finally {
      setLoading(false);
      setUploadProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const handleZipUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError(null);
    setUploadProgress('Reading zip file...');

    try {
      const zip = new JSZip();
      const zipContent = await zip.loadAsync(file);
      const filesToUpload: { path: string; content: string; encoding: 'base64' }[] = [];

      let processedCount = 0;
      const fileEntries = Object.entries(zipContent.files).filter(([_, zipEntry]) => !zipEntry.dir);
      const totalFiles = fileEntries.length;

      if (totalFiles === 0) {
        throw new Error('The zip file is empty.');
      }

      for (const [relativePath, zipEntry] of fileEntries) {
        // Skip hidden files like .DS_Store
        if (relativePath.includes('__MACOSX') || relativePath.startsWith('.')) continue;

        setUploadProgress(`Extracting file ${processedCount + 1}/${totalFiles}...`);

        const base64Content = await zipEntry.async('base64');
        const fullPath = currentPath ? `${currentPath}/${relativePath}` : relativePath;

        filesToUpload.push({
          path: fullPath,
          content: base64Content,
          encoding: 'base64',
        });
        processedCount++;
      }

      const github = new GitHubService(token);
      await github.uploadFiles(
        selectedRepo.owner.login,
        selectedRepo.name,
        selectedRepo.default_branch,
        filesToUpload,
        `Unzip and upload ${file.name} via Mobile Manager`,
        (current, total) => setUploadProgress(`Pushing ${current}/${total} files to GitHub...`)
      );

      setSuccess('Zip extracted and files pushed successfully!');
      await loadContents(selectedRepo, currentPath);
    } catch (err: any) {
      setError(err.message || 'Failed to process zip file');
    } finally {
      setLoading(false);
      setUploadProgress(null);
      if (zipInputRef.current) zipInputRef.current.value = '';
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const handleCreateFolder = () => {
    setNewFolderName('');
    setIsCreatingFolder(true);
  };

  const confirmCreateFolder = async () => {
    if (!newFolderName.trim()) return;

    setLoading(true);
    setError(null);
    try {
      const github = new GitHubService(token);
      const folderPath = currentPath ? `${currentPath}/${newFolderName.trim()}` : newFolderName.trim();
      const keepFilePath = `${folderPath}/.gitkeep`;

      await github.uploadFiles(
        selectedRepo.owner.login,
        selectedRepo.name,
        selectedRepo.default_branch,
        [
          {
            path: keepFilePath,
            content: '# Folder placeholder created via GitHub Mobile Manager',
            encoding: 'utf-8',
          },
        ],
        `Create folder ${newFolderName.trim()}`
      );

      setSuccess(`Folder ${newFolderName.trim()} created!`);
      setIsCreatingFolder(false);
      setNewFolderName('');
      await loadContents(selectedRepo, currentPath);
    } catch (err: any) {
      setError(err.message || 'Failed to create folder');
    } finally {
      setLoading(false);
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  const handleGitHubOAuth = async (omitRedirectUri: boolean = false) => {
    setLoading(true);
    setError(null);
    try {
      const originParam = typeof window !== 'undefined' ? encodeURIComponent(window.location.origin) : '';
      const queryStr = `?origin=${originParam}${omitRedirectUri ? '&omitRedirectUri=true' : ''}`;
      const res = await fetch(`/api/auth/github/url${queryStr}`);
      const data = await res.json();

      if (!res.ok || !data.url) {
        setIsOauthConfigured(false);
        setShowOauthGuide(true);
        throw new Error(data.error || 'GitHub OAuth is not configured on the server yet.');
      }

      const width = 600;
      const height = 700;
      const left = typeof window !== 'undefined' ? window.screenX + (window.outerWidth - width) / 2 : 100;
      const top = typeof window !== 'undefined' ? window.screenY + (window.outerHeight - height) / 2 : 100;

      const popup = window.open(
        data.url,
        'github_oauth_popup',
        `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,status=yes`
      );

      if (!popup || popup.closed || typeof popup.closed === 'undefined') {
        setError('Popup blocked by browser. Please allow popups for this site to sign in with GitHub.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to initiate GitHub OAuth login');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopiedCallback(true);
      setTimeout(() => setCopiedCallback(false), 2000);
    }
  };

  // Open file in Codespace Editor
  const handleOpenFile = async (item: any) => {
    if (item.type === 'dir') {
      loadContents(selectedRepo, item.path);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const github = new GitHubService(token);
      const fileData: any = await github.getRepoContents(
        selectedRepo.owner.login,
        selectedRepo.name,
        item.path,
        selectedRepo.default_branch
      );

      let decodedContent = '';
      if (fileData.encoding === 'base64' && fileData.content) {
        decodedContent = decodeBase64ToUtf8(fileData.content);
      } else if (typeof fileData.content === 'string') {
        decodedContent = fileData.content;
      }

      setEditingFile({
        name: item.name,
        path: item.path,
        content: decodedContent,
        initialContent: decodedContent,
        sha: item.sha || fileData.sha,
        downloadUrl: item.download_url || fileData.download_url,
        isNew: false,
      });
      setFileCommitMessage(`Update ${item.name} via Mobile Codespace`);
      setCodeSearchQuery('');
      setShowCodeSearch(false);
    } catch (err: any) {
      setError(err.message || `Failed to open ${item.name}`);
    } finally {
      setLoading(false);
    }
  };

  // Open modal to input new code file name
  const handleCreateNewCodeFile = () => {
    setNewFileNameInput('');
    setIsNewFileInputModalOpen(true);
  };

  const confirmCreateNewCodeFile = () => {
    if (!newFileNameInput.trim()) return;
    const fileName = newFileNameInput.trim();
    const filePath = currentPath ? `${currentPath}/${fileName}` : fileName;

    const ext = fileName.split('.').pop()?.toLowerCase() || '';
    let initialTemplate = '';
    if (ext === 'kt' || ext === 'kts') {
      initialTemplate = `fun main() {\n    println("Hello, Kotlin in Codespace!")\n}\n`;
    } else if (ext === 'java') {
      const className = fileName.replace(/\.java$/, '') || 'Main';
      initialTemplate = `public class ${className} {\n    public static void main(String[] args) {\n        System.out.println("Hello, Java in Codespace!");\n    }\n}\n`;
    } else if (ext === 'json') {
      initialTemplate = `{\n  "name": "${fileName.replace('.json', '')}",\n  "version": "1.0.0"\n}\n`;
    } else if (ext === 'ts' || ext === 'tsx' || ext === 'js' || ext === 'jsx') {
      initialTemplate = `// ${fileName}\n\nexport function main() {\n  console.log("Running ${fileName}");\n}\n`;
    } else if (ext === 'py') {
      initialTemplate = `# ${fileName}\n\ndef main():\n    print("Hello from Python Codespace")\n\nif __name__ == "__main__":\n    main()\n`;
    } else if (ext === 'md') {
      initialTemplate = `# ${fileName.replace('.md', '')}\n\nCreated with GitHub Mobile Codespace Editor.\n`;
    }

    setEditingFile({
      name: fileName,
      path: filePath,
      content: initialTemplate,
      initialContent: '',
      isNew: true,
    });
    setFileCommitMessage(`Create ${fileName} via Mobile Codespace`);
    setIsNewFileInputModalOpen(false);
  };

  // Save and Commit file
  const handleSaveAndCommit = async () => {
    if (!editingFile || !selectedRepo) return;

    setIsSavingFile(true);
    setError(null);
    try {
      const github = new GitHubService(token);
      const commitMsg = fileCommitMessage.trim() || `Update ${editingFile.name} via Mobile Codespace`;

      await github.uploadFiles(
        selectedRepo.owner.login,
        selectedRepo.name,
        selectedRepo.default_branch,
        [
          {
            path: editingFile.path,
            content: editingFile.content,
            encoding: 'utf-8',
          },
        ],
        commitMsg
      );

      setSuccess(`Committed ${editingFile.name} successfully!`);
      setEditingFile(null);
      await loadContents(selectedRepo, currentPath);
    } catch (err: any) {
      setError(err.message || 'Failed to save and commit file');
    } finally {
      setIsSavingFile(false);
      setTimeout(() => setSuccess(null), 3000);
    }
  };

  // Format Code or JSON
  const handleFormatCode = () => {
    if (!editingFile) return;
    const ext = editingFile.name.split('.').pop()?.toLowerCase() || '';

    if (ext === 'json') {
      try {
        const parsed = JSON.parse(editingFile.content);
        const formatted = JSON.stringify(parsed, null, 2);
        setEditingFile({ ...editingFile, content: formatted });
        setCodeFormatNotice('Formatted JSON successfully!');
      } catch (e: any) {
        setCodeFormatNotice('Invalid JSON format: ' + e.message);
      }
    } else {
      const lines = editingFile.content.split('\n');
      let indentLevel = 0;
      const formattedLines = lines.map((line) => {
        let trimmed = line.trim();
        if (trimmed.startsWith('}') || trimmed.startsWith(']') || trimmed.startsWith(')')) {
          indentLevel = Math.max(0, indentLevel - 1);
        }
        const indented = '  '.repeat(indentLevel) + trimmed;
        if (trimmed.endsWith('{') || trimmed.endsWith('[') || trimmed.endsWith('(')) {
          indentLevel++;
        }
        return indented;
      });
      setEditingFile({ ...editingFile, content: formattedLines.join('\n') });
      setCodeFormatNotice('Auto-formatted indentation');
    }
    setTimeout(() => setCodeFormatNotice(null), 2500);
  };

  // Handle Tab key in Textarea for code editing
  const handleKeyDownInEditor = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const textarea = e.currentTarget;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const value = editingFile?.content || '';

      const newValue = value.substring(0, start) + '  ' + value.substring(end);
      if (editingFile) {
        setEditingFile({ ...editingFile, content: newValue });
      }

      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 2;
      }, 0);
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-50 dark:bg-zinc-950 p-4 transition-colors">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 p-6 sm:p-8 shadow-xl border border-zinc-100 dark:border-zinc-800 transition-colors">
          <div className="flex justify-between items-start mb-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-md">
              <svg className="h-8 w-8 fill-current" viewBox="0 0 24 24">
                <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
            </div>
            <button
              onClick={toggleDarkMode}
              className="rounded-xl p-2 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              title="Toggle Dark Mode"
            >
              {darkMode ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5 text-zinc-600" />}
            </button>
          </div>

          <div className="mb-6 text-center">
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">GitHub Mobile Manager</h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Sign in with GitHub OAuth or Token
            </p>
          </div>

          {/* Login Option Tabs */}
          <div className="mb-6 flex rounded-xl bg-zinc-100 dark:bg-zinc-800/80 p-1">
            <button
              onClick={() => { setLoginTab('oauth'); setError(null); }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                loginTab === 'oauth'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              GitHub OAuth (1-Click)
            </button>
            <button
              onClick={() => { setLoginTab('pat'); setError(null); }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-all ${
                loginTab === 'pat'
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-sm'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              Access Token (PAT)
            </button>
          </div>

          {loginTab === 'oauth' ? (
            <div className="space-y-4">
              <button
                onClick={() => handleGitHubOAuth(false)}
                disabled={loading}
                className="group relative flex w-full items-center justify-center space-x-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 px-4 py-3.5 font-semibold text-white dark:text-zinc-900 shadow-md hover:bg-zinc-800 dark:hover:bg-white disabled:opacity-60 transition-all active:scale-[0.99]"
              >
                <svg className="h-5 w-5 fill-current text-white dark:text-zinc-900 transition-transform group-hover:scale-110" viewBox="0 0 24 24">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
                <span>{loading ? 'Opening GitHub...' : 'Sign in with GitHub'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleGitHubOAuth(true)}
                disabled={loading}
                className="flex w-full items-center justify-center space-x-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
              >
                <span>Fallback: Sign in using GitHub App Default Callback</span>
              </button>

              <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                <div className="flex items-center space-x-2 font-semibold text-amber-800 dark:text-amber-300">
                  <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                  <span>Seeing &quot;Invalid Redirect URI&quot;?</span>
                </div>
                <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 leading-relaxed">
                  GitHub requires the <strong>Authorization callback URL</strong> in your GitHub Developer Settings to match your exact current URL.
                </p>
                <div className="mt-1.5 flex items-center justify-between rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-zinc-900 p-2 font-mono text-[10px]">
                  <span className="truncate max-w-[210px] text-zinc-800 dark:text-zinc-200">{currentCallbackUrl}</span>
                  <button
                    type="button"
                    onClick={() => copyToClipboard(currentCallbackUrl)}
                    className="ml-2 flex items-center space-x-1 rounded bg-amber-100 dark:bg-amber-900/60 px-2 py-1 text-[10px] font-sans font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-200"
                  >
                    {copiedCallback ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedCallback ? 'Copied!' : 'Copy URL'}</span>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-100 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-300">
                <div className="flex items-center space-x-2 font-medium">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0" />
                  <span>Secure 1-Click Authentication</span>
                </div>
                <p className="mt-1 text-[11px] text-emerald-700/80 dark:text-emerald-400/80 leading-relaxed">
                  Authenticates directly with GitHub via OAuth 2.0. No personal tokens needed.
                </p>
              </div>

              {/* OAuth App Configuration Notice */}
              <div className="mt-4 border-t border-zinc-100 dark:border-zinc-800 pt-3">
                <button
                  type="button"
                  onClick={() => setShowOauthGuide(!showOauthGuide)}
                  className="flex w-full items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors"
                >
                  <span className="flex items-center space-x-1.5">
                    <HelpCircle className="h-3.5 w-3.5 text-zinc-400" />
                    <span>OAuth App Setup Instructions</span>
                  </span>
                  {showOauthGuide ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>

                {showOauthGuide && (
                  <div className="mt-3 space-y-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 p-3.5 text-xs text-zinc-600 dark:text-zinc-400">
                    <p className="font-semibold text-zinc-800 dark:text-zinc-200">GitHub OAuth Setup Guide:</p>
                    <ol className="list-decimal pl-4 space-y-2 text-[11px] leading-relaxed">
                      <li>
                        Go to{' '}
                        <a
                          href="https://github.com/settings/developers"
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-blue-600 dark:text-blue-400 underline hover:text-blue-700"
                        >
                          GitHub Developer Settings <ExternalLink className="inline h-2.5 w-2.5" />
                        </a>{' '}
                        &rarr; <strong>OAuth Apps</strong> &rarr; <strong>New OAuth App</strong>.
                      </li>
                      <li>
                        Set <strong>Authorization callback URL</strong> to:
                        <div className="mt-1 flex items-center justify-between rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-2 font-mono text-[10px] text-zinc-800 dark:text-zinc-200">
                          <span className="truncate max-w-[210px]">{currentCallbackUrl}</span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(currentCallbackUrl)}
                            className="ml-2 flex items-center space-x-1 rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-sans font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200"
                          >
                            {copiedCallback ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                            <span>{copiedCallback ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </li>
                      <li>
                        Set environment variables in project settings:
                        <div className="mt-1 font-mono text-[10px] text-zinc-700 dark:text-zinc-300 bg-zinc-200/70 dark:bg-zinc-800 p-1.5 rounded">
                          GITHUB_CLIENT_ID=your_client_id<br />
                          GITHUB_CLIENT_SECRET=your_client_secret
                        </div>
                      </li>
                    </ol>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300">Personal Access Token</label>
                  <a
                    href="https://github.com/settings/tokens/new?scopes=repo"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Generate token &rarr;
                  </a>
                </div>
                <div className="relative mt-1">
                  <input
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    className="block w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 pl-10 pr-4 py-3 text-sm shadow-sm focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500"
                    placeholder="ghp_..."
                  />
                  <Key className="absolute left-3 top-3.5 h-4 w-4 text-zinc-400" />
                </div>
              </div>
              <button
                onClick={() => handleLogin()}
                disabled={!token || loading}
                className="w-full rounded-xl bg-zinc-900 dark:bg-zinc-100 px-4 py-3.5 font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-white disabled:opacity-50 transition-colors shadow-sm"
              >
                {loading ? 'Connecting...' : 'Connect with Token'}
              </button>
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 p-3 text-center text-xs text-red-600 dark:text-red-400 flex items-center justify-center space-x-2">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-900/90 backdrop-blur-md px-4 py-3 shadow-sm transition-colors">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3 min-w-0">
            {selectedRepo ? (
              <button onClick={handleBack} className="rounded-full p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors">
                <ArrowLeft className="h-5 w-5" />
              </button>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={user?.avatar_url} alt="Avatar" className="h-8 w-8 rounded-full border border-zinc-200 dark:border-zinc-700" referrerPolicy="no-referrer" />
            )}
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[180px] sm:max-w-xs">
              {selectedRepo ? selectedRepo.name : user?.login}
            </h1>
          </div>
          <div className="flex items-center space-x-1">
            <button
              onClick={toggleDarkMode}
              className="rounded-full p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors"
              title="Toggle Theme"
            >
              {darkMode ? <Sun className="h-5 w-5 text-amber-400" /> : <Moon className="h-5 w-5 text-zinc-600" />}
            </button>
            <button onClick={handleRefresh} disabled={loading} className="rounded-full p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 disabled:opacity-50 transition-colors">
              <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button onClick={handleLogout} className="rounded-full p-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors" title="Logout">
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
        {selectedRepo && (
          <div className="mt-2 flex items-center space-x-2 overflow-x-auto text-xs text-zinc-500 dark:text-zinc-400 pb-1 font-mono">
            <span className="whitespace-nowrap font-medium text-zinc-800 dark:text-zinc-200">{selectedRepo.name}</span>
            {currentPath.split('/').map((part, i) => part && (
              <span key={i} className="flex items-center whitespace-nowrap">
                <span className="mx-1 text-zinc-400">/</span>
                <span>{part}</span>
              </span>
            ))}
          </div>
        )}
      </header>

      {/* Notifications */}
      {error && (
        <div className="m-4 flex items-center space-x-2 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 p-3 text-red-700 dark:text-red-300">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}
      {success && (
        <div className="m-4 flex items-center space-x-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 p-3 text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-5 w-5 flex-shrink-0" />
          <p className="text-sm">{success}</p>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-4">
        {!selectedRepo ? (
          loading && repos.length === 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="flex items-center space-x-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 animate-pulse">
                  <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-zinc-200 dark:bg-zinc-800"></div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-4 w-24 rounded bg-zinc-200 dark:bg-zinc-800"></div>
                    <div className="h-3 w-16 rounded bg-zinc-200 dark:bg-zinc-800"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {repos.map((repo) => (
                <button
                  key={repo.id}
                  onClick={() => loadContents(repo)}
                  className="flex items-center space-x-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 text-left hover:border-zinc-300 dark:hover:border-zinc-700 hover:shadow-sm transition-all"
                >
                  <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-800">
                    <Folder className="h-5 w-5 text-zinc-600 dark:text-zinc-400" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-zinc-900 dark:text-zinc-100">{repo.name}</p>
                    <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{repo.private ? 'Private' : 'Public'} • {repo.default_branch}</p>
                  </div>
                </button>
              ))}
            </div>
          )
        ) : (
          <div className="space-y-3">
            {/* Action Bar */}
            <div className="flex flex-wrap gap-2">
              <input
                type="file"
                multiple
                className="hidden"
                ref={fileInputRef}
                onChange={handleFileUpload}
              />
              <input
                type="file"
                accept=".zip"
                className="hidden"
                ref={zipInputRef}
                onChange={handleZipUpload}
              />
              <button
                onClick={handleCreateNewCodeFile}
                disabled={loading}
                className="flex items-center space-x-1.5 rounded-lg bg-blue-600 dark:bg-blue-500 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 transition-colors shadow-sm"
              >
                <Code2 className="h-4 w-4" />
                <span>New Code File</span>
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className="flex items-center space-x-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-3 py-2 text-xs font-semibold text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-white disabled:opacity-50 transition-colors shadow-sm"
              >
                <Upload className="h-4 w-4" />
                <span>Upload</span>
              </button>
              <button
                onClick={() => zipInputRef.current?.click()}
                disabled={loading}
                className="flex items-center space-x-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
              >
                <FileArchive className="h-4 w-4 text-amber-500" />
                <span>Unzip & Push</span>
              </button>
              <button
                onClick={handleCreateFolder}
                disabled={loading}
                className="flex items-center space-x-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
              >
                <Plus className="h-4 w-4" />
                <span>Folder</span>
              </button>
            </div>

            {/* File List */}
            <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 transition-colors">
              {loading && contents.length === 0 ? (
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <li key={i} className="flex items-center justify-between p-3 animate-pulse">
                      <div className="flex items-center space-x-3">
                        <div className="h-5 w-5 rounded bg-zinc-200 dark:bg-zinc-800"></div>
                        <div className="h-4 w-32 rounded bg-zinc-200 dark:bg-zinc-800"></div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : contents.length === 0 ? (
                <div className="p-8 text-center text-zinc-500 dark:text-zinc-400 text-sm">This folder is empty</div>
              ) : (
                <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {contents
                    .sort((a, b) => {
                      if (a.type === b.type) return a.name.localeCompare(b.name);
                      return a.type === 'dir' ? -1 : 1;
                    })
                    .map((item) => {
                      const lang = item.type === 'file' ? getLanguageInfo(item.name) : null;
                      return (
                        <li key={item.name} className="flex items-center justify-between p-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors group">
                          <button
                            className="flex flex-1 items-center space-x-3 min-w-0 text-left"
                            onClick={() => handleOpenFile(item)}
                          >
                            {item.type === 'dir' ? (
                              <Folder className="h-5 w-5 flex-shrink-0 text-blue-500" />
                            ) : (
                              <span className={`inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-mono font-bold rounded ${lang?.color || 'bg-zinc-200 text-zinc-700'}`}>
                                {lang?.badge || 'FILE'}
                              </span>
                            )}
                            <span className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-200 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                              {item.name}
                            </span>
                          </button>
                          <div className="ml-2 flex items-center space-x-1">
                            {item.type === 'file' && (
                              <button
                                onClick={() => handleOpenFile(item)}
                                className="rounded p-1.5 text-zinc-400 hover:bg-blue-50 dark:hover:bg-blue-950 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                                title="Open in Codespace Editor"
                              >
                                <Code2 className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(item)}
                              disabled={loading}
                              className="rounded p-1.5 text-zinc-400 hover:bg-red-50 dark:hover:bg-red-950 hover:text-red-500 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                </ul>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Mobile Codespace Editor Modal */}
      {editingFile && (
        <div className="fixed inset-0 z-50 flex flex-col bg-zinc-950 text-zinc-100 animate-in fade-in duration-200">
          {/* Top Bar */}
          <div className="flex items-center justify-between border-b border-zinc-800 bg-zinc-900 px-4 py-3">
            <div className="flex items-center space-x-2 min-w-0">
              <span className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded ${getLanguageInfo(editingFile.name).color}`}>
                {getLanguageInfo(editingFile.name).badge}
              </span>
              <span className="font-mono text-sm font-semibold truncate text-zinc-100 max-w-[180px] sm:max-w-xs">
                {editingFile.name}
              </span>
              {editingFile.content !== editingFile.initialContent && (
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-300 border border-amber-500/30">
                  Unsaved
                </span>
              )}
            </div>

            <div className="flex items-center space-x-1">
              <button
                onClick={handleFormatCode}
                className="flex items-center space-x-1 rounded bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-700 hover:text-white transition-colors"
                title="Format Code / JSON"
              >
                <Wand2 className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden sm:inline">Format</span>
              </button>

              <button
                onClick={() => setShowCodeSearch(!showCodeSearch)}
                className={`rounded p-1.5 transition-colors ${showCodeSearch ? 'bg-blue-600 text-white' : 'text-zinc-400 hover:bg-zinc-800'}`}
                title="Search Code"
              >
                <Search className="h-4 w-4" />
              </button>

              <button
                onClick={() => setWordWrap(!wordWrap)}
                className={`rounded p-1.5 transition-colors ${wordWrap ? 'bg-zinc-800 text-zinc-200' : 'text-zinc-500 hover:bg-zinc-800'}`}
                title="Toggle Line Wrap"
              >
                <WrapText className="h-4 w-4" />
              </button>

              <button
                onClick={() => setShowLineNumbers(!showLineNumbers)}
                className={`rounded p-1.5 transition-colors ${showLineNumbers ? 'bg-zinc-800 text-zinc-200' : 'text-zinc-500 hover:bg-zinc-800'}`}
                title="Toggle Line Numbers"
              >
                <AlignLeft className="h-4 w-4" />
              </button>

              <a
                href={`https://github.dev/${selectedRepo?.owner.login}/${selectedRepo?.name}/blob/${selectedRepo?.default_branch}/${editingFile.path}`}
                target="_blank"
                rel="noreferrer"
                className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                title="Open in github.dev Web Editor"
              >
                <ExternalLink className="h-4 w-4" />
              </a>

              <button
                onClick={() => setEditingFile(null)}
                className="rounded p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Quick Notice */}
          {codeFormatNotice && (
            <div className="bg-amber-500/10 border-b border-amber-500/20 px-4 py-1.5 text-xs text-amber-300 flex items-center space-x-2">
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              <span>{codeFormatNotice}</span>
            </div>
          )}

          {/* Search bar */}
          {showCodeSearch && (
            <div className="flex items-center space-x-2 border-b border-zinc-800 bg-zinc-900/80 px-4 py-2">
              <Search className="h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={codeSearchQuery}
                onChange={(e) => setCodeSearchQuery(e.target.value)}
                placeholder="Search in file..."
                className="flex-1 bg-transparent text-xs text-zinc-100 placeholder-zinc-500 outline-none"
                autoFocus
              />
              {codeSearchQuery && (
                <span className="text-[10px] text-zinc-400 font-mono">
                  {(editingFile.content.match(new RegExp(codeSearchQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')) || []).length} matches
                </span>
              )}
            </div>
          )}

          {/* Editor Body */}
          <div className="flex flex-1 overflow-hidden relative bg-[#0d1117]">
            {/* Line Numbers */}
            {showLineNumbers && (
              <div className="select-none py-3 px-2 text-right font-mono text-xs text-zinc-600 bg-zinc-950 border-r border-zinc-800/80 leading-relaxed overflow-hidden">
                {editingFile.content.split('\n').map((_, idx) => (
                  <div key={idx}>{idx + 1}</div>
                ))}
              </div>
            )}

            {/* Code Textarea */}
            <textarea
              ref={codeTextareaRef}
              value={editingFile.content}
              onChange={(e) => setEditingFile({ ...editingFile, content: e.target.value })}
              onKeyDown={handleKeyDownInEditor}
              spellCheck={false}
              className={`flex-1 w-full bg-transparent p-3 font-mono text-xs sm:text-sm text-emerald-300 leading-relaxed outline-none resize-none ${
                wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'
              }`}
              placeholder="Start coding here..."
            />
          </div>

          {/* Bottom Commit Footer */}
          <div className="border-t border-zinc-800 bg-zinc-900 p-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <input
                type="text"
                value={fileCommitMessage}
                onChange={(e) => setFileCommitMessage(e.target.value)}
                placeholder="Commit message"
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
              />

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setEditingFile(null)}
                  disabled={isSavingFile}
                  className="flex-1 sm:flex-none rounded-lg border border-zinc-700 bg-zinc-800 px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-700 transition-colors"
                >
                  Discard
                </button>
                <button
                  onClick={handleSaveAndCommit}
                  disabled={isSavingFile || (editingFile.content === editingFile.initialContent && !editingFile.isNew)}
                  className="flex-1 sm:flex-none flex items-center justify-center space-x-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors shadow-sm"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{isSavingFile ? 'Committing...' : 'Commit Changes'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* New Code File Modal */}
      {isNewFileInputModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 p-6 shadow-xl border border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center space-x-2 mb-2">
              <Code2 className="h-5 w-5 text-blue-500" />
              <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Create New Code File</h3>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-4">
              Enter filename e.g. <span className="font-mono text-blue-600 dark:text-blue-400">Main.kt</span>, <span className="font-mono text-orange-600 dark:text-orange-400">App.java</span>, or <span className="font-mono text-amber-600 dark:text-amber-400">data.json</span>
            </p>
            <div>
              <input
                type="text"
                value={newFileNameInput}
                onChange={(e) => setNewFileNameInput(e.target.value)}
                placeholder="e.g. Main.kt, App.java, config.json"
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') confirmCreateNewCodeFile();
                  if (e.key === 'Escape') setIsNewFileInputModalOpen(false);
                }}
              />
            </div>
            <div className="mt-6 flex space-x-3">
              <button
                onClick={() => setIsNewFileInputModalOpen(false)}
                className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmCreateNewCodeFile}
                disabled={!newFileNameInput.trim()}
                className="flex-1 rounded-xl bg-blue-600 dark:bg-blue-500 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:hover:bg-blue-600 disabled:opacity-50 transition-colors shadow-sm"
              >
                Open in Editor
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 p-6 shadow-xl border border-zinc-100 dark:border-zinc-800">
            <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Delete {itemToDelete.type === 'dir' ? 'Folder' : 'File'}</h3>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              Are you sure you want to delete <span className="font-semibold text-zinc-900 dark:text-zinc-100">{itemToDelete.name}</span>? This action cannot be undone.
            </p>
            <div className="mt-6 flex space-x-3">
              <button
                onClick={() => setItemToDelete(null)}
                disabled={loading}
                className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={loading}
                className="flex-1 rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50 transition-colors shadow-sm"
              >
                {loading ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Folder Modal */}
      {isCreatingFolder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 p-6 shadow-xl border border-zinc-100 dark:border-zinc-800">
            <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">New Folder</h3>
            <div className="mt-4">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Folder name"
                className="w-full rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 px-4 py-2 text-sm focus:border-zinc-500 focus:outline-none focus:ring-1 focus:ring-zinc-500"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') confirmCreateFolder();
                  if (e.key === 'Escape') {
                    setIsCreatingFolder(false);
                    setNewFolderName('');
                  }
                }}
              />
            </div>
            <div className="mt-6 flex space-x-3">
              <button
                onClick={() => {
                  setIsCreatingFolder(false);
                  setNewFolderName('');
                }}
                disabled={loading}
                className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmCreateFolder}
                disabled={loading || !newFolderName.trim()}
                className="flex-1 rounded-xl bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-sm font-medium text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-white disabled:opacity-50 transition-colors shadow-sm"
              >
                {loading ? 'Creating...' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upload Progress Modal */}
      {uploadProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-zinc-900 p-6 shadow-xl text-center border border-zinc-100 dark:border-zinc-800">
            <RefreshCw className="mx-auto mb-4 h-8 w-8 animate-spin text-zinc-900 dark:text-zinc-100" />
            <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Processing</h3>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{uploadProgress}</p>
          </div>
        </div>
      )}
    </div>
  );
}
