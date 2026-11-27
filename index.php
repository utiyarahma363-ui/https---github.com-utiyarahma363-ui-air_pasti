<?php
/**
 * AIR PASTI - Apache Laragon Entry Point
 * Memungkinkan akses langsung via Apache Laragon:
 * http://localhost/Air%20Pasti/ atau http://air-pasti.test/
 */

$frontendIndex = __DIR__ . '/frontend/dist/index.html';
$frontendSourceIndex = __DIR__ . '/frontend/index.html';
$fallbackIndex = __DIR__ . '/public/index.html';
$targetFile = file_exists($frontendIndex)
    ? $frontendIndex
    : (file_exists($frontendSourceIndex) ? $frontendSourceIndex : $fallbackIndex);

if (file_exists($targetFile)) {
    // Membaca dan melayani langsung berkas HTML frontend
    $content = file_get_contents($targetFile);
    $subfolder = $targetFile === $frontendIndex
        ? 'frontend/dist'
        : ($targetFile === $frontendSourceIndex ? 'frontend' : 'public');
    // Deteksi base href otomatis sesuai direktori saat ini di Apache
    if (strpos($content, '<base') === false) {
        $baseDir = rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? ''), '/\\');
        $baseHref = ($baseDir === '' || $baseDir === '/') ? '/' . $subfolder . '/' : $baseDir . '/' . $subfolder . '/';
        $baseTag = '<base href="' . htmlspecialchars($baseHref) . '">';
        $content = str_replace('<head>', "<head>\n  " . $baseTag, $content);
    }
    $content = str_replace('="/assets/', '="assets/', $content);
    echo $content;
} else {
    header("Location: frontend/");
    exit;
}

