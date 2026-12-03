/*
 * tiny-museum-server — a minimal static HTTP/1.0 server for the
 * "dRAMe de la pénurie" challenge. Statically linked, runs FROM scratch.
 *
 *  - serves files from /www (or argv[1]), port 8080 (or argv[2])
 *  - files are stored pre-gzipped (foo.html.gz) to save disk space; they are
 *    sent with "Content-Encoding: gzip" (supported by every modern browser)
 *  - refuses path traversal, only GET/HEAD, one forked process per client
 *  - no dynamic allocation, no libc stdio
 */
#include <errno.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <signal.h>
#include <string.h>
#include <sys/socket.h>
#include <sys/stat.h>
#include <sys/time.h>
#include <unistd.h>
#include <stdlib.h>

#define BUF 8192

static const char *root = "/www";

static void put(int fd, const char *s) {
  size_t n = strlen(s);
  while (n) {
    ssize_t w = write(fd, s, n);
    if (w <= 0) return;
    s += w;
    n -= (size_t)w;
  }
}

static const char *mime(const char *path) {
  const char *dot = strrchr(path, '.');
  if (!dot) return "application/octet-stream";
  if (!strcmp(dot, ".html")) return "text/html; charset=utf-8";
  if (!strcmp(dot, ".css")) return "text/css; charset=utf-8";
  if (!strcmp(dot, ".js")) return "text/javascript; charset=utf-8";
  if (!strcmp(dot, ".json")) return "application/json; charset=utf-8";
  if (!strcmp(dot, ".svg")) return "image/svg+xml";
  if (!strcmp(dot, ".webmanifest")) return "application/manifest+json";
  if (!strcmp(dot, ".png")) return "image/png";
  return "application/octet-stream";
}

static void utoa(unsigned long v, char *out) {
  char tmp[24];
  int i = 0;
  do { tmp[i++] = (char)('0' + v % 10); v /= 10; } while (v);
  while (i) *out++ = tmp[--i];
  *out = 0;
}

/* Try path (+".gz"). Returns fd or -1; sets *gz and *size. */
static int open_file(const char *path, int *gz, off_t *size) {
  char p[1024];
  struct stat st;
  size_t n = strlen(path);
  if (n + 4 >= sizeof p) return -1;
  memcpy(p, path, n);
  memcpy(p + n, ".gz", 4);
  for (int attempt = 0; attempt < 2; attempt++) {
    if (attempt == 1) p[n] = 0;
    if (stat(p, &st) == 0 && S_ISREG(st.st_mode)) {
      int fd = open(p, O_RDONLY);
      if (fd >= 0) { *gz = (attempt == 0); *size = st.st_size; return fd; }
    }
  }
  return -1;
}

static void respond(int c, int status, const char *path, int fd, int gz, off_t size, int head) {
  char len[24];
  utoa((unsigned long)size, len);
  put(c, status == 200 ? "HTTP/1.0 200 OK\r\n" : "HTTP/1.0 404 Not Found\r\n");
  put(c, "Content-Type: "); put(c, mime(path)); put(c, "\r\n");
  put(c, "Content-Length: "); put(c, len); put(c, "\r\n");
  if (gz) put(c, "Content-Encoding: gzip\r\n");
  put(c, "X-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nX-Frame-Options: DENY\r\n"
         "Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'\r\n"
         "Connection: close\r\n\r\n");
  if (head) return;
  char buf[BUF];
  ssize_t r;
  while ((r = read(fd, buf, sizeof buf)) > 0) {
    ssize_t off = 0;
    while (off < r) {
      ssize_t w = write(c, buf + off, (size_t)(r - off));
      if (w <= 0) return;
      off += w;
    }
  }
}

static void handle(int c) {
  char req[2048];
  ssize_t n = read(c, req, sizeof req - 1);
  if (n <= 0) return;
  req[n] = 0;
  int head = 0;
  char *p;
  if (!strncmp(req, "GET ", 4)) p = req + 4;
  else if (!strncmp(req, "HEAD ", 5)) { p = req + 5; head = 1; }
  else { put(c, "HTTP/1.0 405 Method Not Allowed\r\nContent-Length: 0\r\n\r\n"); return; }

  char *end = p;
  while (*end && *end != ' ' && *end != '?' && *end != '#' && *end != '\r') end++;
  *end = 0;

  /* Decode %XX then reject anything suspicious. */
  char url[900];
  size_t j = 0;
  for (char *s = p; *s && j < sizeof url - 12; s++) {
    if (*s == '%' && s[1] && s[2]) {
      char h[3] = { s[1], s[2], 0 };
      url[j++] = (char)strtol(h, 0, 16);
      s += 2;
    } else url[j++] = *s;
  }
  url[j] = 0;
  if (url[0] != '/' || strstr(url, "..") || strchr(url, '\\') || memchr(url, 0, j) != NULL) j = 0;

  char path[1024];
  size_t rl = strlen(root);
  memcpy(path, root, rl);
  if (j == 0) { memcpy(path + rl, "/404.html", 10); }
  else {
    memcpy(path + rl, url, j + 1);
    struct stat st;
    if (path[rl + j - 1] == '/') strcat(path, "index.html");
    else if (stat(path, &st) == 0 && S_ISDIR(st.st_mode)) {
      /* /pitch -> /pitch/ */
      put(c, "HTTP/1.0 301 Moved Permanently\r\nLocation: ");
      put(c, url); put(c, "/\r\nContent-Length: 0\r\n\r\n");
      return;
    }
  }

  int gz = 0;
  off_t size = 0;
  int fd = j ? open_file(path, &gz, &size) : -1;
  int status = 200;
  if (fd < 0) {
    memcpy(path + rl, "/404.html", 10);
    fd = open_file(path, &gz, &size);
    status = 404;
    if (fd < 0) { put(c, "HTTP/1.0 404 Not Found\r\nContent-Length: 3\r\n\r\n404"); return; }
  }
  respond(c, status, path, fd, gz, size, head);
  close(fd);
}

int main(int argc, char **argv) {
  if (argc > 1) root = argv[1];
  int port = argc > 2 ? atoi(argv[2]) : 8080;
  signal(SIGCHLD, SIG_IGN); /* auto-reap children */
  signal(SIGPIPE, SIG_IGN);
  int s = socket(AF_INET, SOCK_STREAM, 0);
  int one = 1;
  setsockopt(s, SOL_SOCKET, SO_REUSEADDR, &one, sizeof one);
  struct sockaddr_in a;
  memset(&a, 0, sizeof a);
  a.sin_family = AF_INET;
  a.sin_port = htons((unsigned short)port);
  a.sin_addr.s_addr = htonl(INADDR_ANY);
  if (bind(s, (struct sockaddr *)&a, sizeof a) || listen(s, 64)) { put(2, "bind/listen failed\n"); return 1; }
  put(1, "tiny-museum-server: listening\n");
  for (;;) {
    int c = accept(s, 0, 0);
    if (c < 0) { if (errno == EINTR) continue; continue; }
    pid_t pid = fork();
    if (pid == 0) {
      close(s);
      struct timeval tv = { 10, 0 };
      setsockopt(c, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);
      setsockopt(c, SOL_SOCKET, SO_SNDTIMEO, &tv, sizeof tv);
      handle(c);
      shutdown(c, SHUT_WR);
      close(c);
      _exit(0);
    }
    close(c);
  }
}
