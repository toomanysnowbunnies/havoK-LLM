// havoK LLM native Windows launcher.
// Starts the portable local server (if it isn't already running) and shows the
// studio in a native WebView2 window. Compiled with the .NET Framework csc.exe.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace HavokLLM
{
    static class Program
    {
        private const string Url = "http://localhost:1420";

        [STAThread]
        static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            string baseDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
            if (!EnsureWebView2(baseDir)) return;
            bool alreadyRunning = IsServerUp();
            Process server = alreadyRunning ? null : StartServer(baseDir);
            Application.Run(new MainForm(baseDir, server));
        }

        // Windows 11 ships WebView2, but older Windows 10 machines may not.
        // The small bootstrapper is bundled in native/tools and installs the runtime on demand.
        private static bool EnsureWebView2(string baseDir)
        {
            try
            {
                CoreWebView2Environment.GetAvailableBrowserVersionString(null);
                return true;
            }
            catch
            {
                string setup = Path.Combine(baseDir, "native", "tools", "MicrosoftEdgeWebview2Setup.exe");
                if (!File.Exists(setup))
                {
                    MessageBox.Show(
                        "The Microsoft WebView2 runtime is required but was not found.\r\n\r\nInstall it from https://developer.microsoft.com/microsoft-edge/webview2/ and try again.",
                        "havoK LLM", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return false;
                }
                DialogResult answer = MessageBox.Show(
                    "havoK LLM needs the Microsoft WebView2 runtime to show its window.\r\n\r\nInstall it now? (needs internet)",
                    "havoK LLM", MessageBoxButtons.YesNo, MessageBoxIcon.Question);
                if (answer != DialogResult.Yes) return false;
                ProcessStartInfo info = new ProcessStartInfo(setup, "/silent /install");
                info.UseShellExecute = false;
                info.CreateNoWindow = true;
                Process installer = Process.Start(info);
                installer.WaitForExit(300000);
                try
                {
                    CoreWebView2Environment.GetAvailableBrowserVersionString(null);
                    return true;
                }
                catch
                {
                    MessageBox.Show(
                        "WebView2 could not be installed automatically.\r\n\r\nDownload it manually from https://developer.microsoft.com/microsoft-edge/webview2/ and try again.",
                        "havoK LLM", MessageBoxButtons.OK, MessageBoxIcon.Error);
                    return false;
                }
            }
        }

        private static bool IsServerUp()
        {
            try
            {
                HttpWebRequest request = (HttpWebRequest)WebRequest.Create(Url);
                request.Timeout = 1500;
                using (request.GetResponse()) { return true; }
            }
            catch
            {
                return false;
            }
        }

        private static Process StartServer(string baseDir)
        {
            string node = Path.Combine(baseDir, "app", "tools", "node-win", "node.exe");
            string server = Path.Combine(baseDir, "scripts", "server", "serve.cjs");
            if (!File.Exists(node))
            {
                MessageBox.Show(
                    "The portable Node.js runtime is missing.\r\n\r\nExpected: " + node + "\r\n\r\nRun windows.bat once to set it up.",
                    "havoK LLM", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return null;
            }
            ProcessStartInfo info = new ProcessStartInfo(node, "\"" + server + "\"");
            info.WorkingDirectory = baseDir;
            info.UseShellExecute = false;
            info.CreateNoWindow = true;
            return Process.Start(info);
        }

        public static void KillTree(Process process)
        {
            if (process == null || process.HasExited) return;
            try
            {
                ProcessStartInfo info = new ProcessStartInfo("taskkill", "/pid " + process.Id + " /T /F");
                info.UseShellExecute = false;
                info.CreateNoWindow = true;
                Process.Start(info);
            }
            catch
            {
                try { process.Kill(); } catch { }
            }
        }
    }

    class MainForm : Form
    {
        private readonly WebView2 webView;
        private readonly Process server;
        private readonly string baseDir;
        private bool ready;

        public MainForm(string baseDir, Process server)
        {
            this.baseDir = baseDir;
            this.server = server;
            Text = "havoK LLM";
            Width = 1440;
            Height = 900;
            MinimumSize = new Size(900, 600);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(20, 22, 26);
            webView = new WebView2();
            webView.Dock = DockStyle.Fill;
            Controls.Add(webView);
            Load += async delegate { await InitAsync(); };
            FormClosed += delegate { Program.KillTree(server); };
        }

        private async Task InitAsync()
        {
            try
            {
                string userData = Path.Combine(baseDir, "app", "cache", "webview2");
                Directory.CreateDirectory(userData);
                CoreWebView2Environment environment = await CoreWebView2Environment.CreateAsync(null, userData, null);
                await webView.EnsureCoreWebView2Async(environment);
                ready = true;
                for (int attempt = 0; attempt < 180; attempt++)
                {
                    if (IsUp()) break;
                    await Task.Delay(500);
                }
                webView.CoreWebView2.Navigate("http://localhost:1420");
            }
            catch (Exception err)
            {
                MessageBox.Show(
                    "The WebView2 runtime is required.\r\n\r\nInstall it from https://go.microsoft.com/fwlink/p/?LinkId=2124703 and try again.\r\n\r\n" + err.Message,
                    "havoK LLM", MessageBoxButtons.OK, MessageBoxIcon.Error);
                try { Process.Start("http://localhost:1420"); } catch { }
                Close();
            }
        }

        private static bool IsUp()
        {
            try
            {
                HttpWebRequest request = (HttpWebRequest)WebRequest.Create("http://localhost:1420");
                request.Timeout = 1000;
                using (request.GetResponse()) { return true; }
            }
            catch
            {
                return false;
            }
        }

        protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
        {
            // F12 opens developer tools in debug builds; keep it available for troubleshooting.
            if (ready && keyData == Keys.F12)
            {
                webView.CoreWebView2.OpenDevToolsWindow();
                return true;
            }
            return base.ProcessCmdKey(ref msg, keyData);
        }
    }
}
