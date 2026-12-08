<?php
if (php_sapi_name() !== 'cli') {
    header("Access-Control-Allow-Origin: *");
    header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
    header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
    header("Access-Control-Allow-Private-Network: true");
    header("Content-Type: application/json; charset=UTF-8");

    if (isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(200);
        exit();
    }
}

require_once __DIR__ . '/PHPMailer/PHPMailer-master/src/Exception.php';
require_once __DIR__ . '/PHPMailer/PHPMailer-master/src/PHPMailer.php';
require_once __DIR__ . '/PHPMailer/PHPMailer-master/src/SMTP.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

// Get payload either from JSON POST, php://stdin (CLI), or $_POST
$input = file_get_contents('php://input');
if (empty($input)) {
    $input = @file_get_contents('php://stdin');
}

$data = json_decode($input, true);
if (!$data && !empty($_POST)) {
    $data = $_POST;
}
if (!$data && isset($argv[1])) {
    $data = json_decode($argv[1], true);
}

$recipientEmail = trim($data['to'] ?? $data['recipientEmail'] ?? '');
$fileName       = trim($data['fileName'] ?? 'Document');
$shareUrl       = trim($data['shareUrl'] ?? 'https://cloudai-web.web.app');
$senderEmail    = trim($data['senderEmail'] ?? 'A CloudMind AI user');
$permission     = trim($data['permission'] ?? 'viewer');

if (empty($recipientEmail) || !filter_var($recipientEmail, FILTER_VALIDATE_EMAIL)) {
    if (php_sapi_name() !== 'cli') {
        http_response_code(400);
    }
    echo json_encode(['success' => false, 'error' => "Valid recipient email is required. Received: '{$recipientEmail}'"]);
    exit(1);
}

$mail = new PHPMailer(true);

try {
    $mail->isSMTP();
    $mail->Host       = 'smtp.gmail.com';
    $mail->SMTPAuth   = true;
    $mail->Username   = 'eleonormilliones003@gmail.com';
    $mail->Password   = 'vokp ehnj kxor ekdt';
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    $mail->Port       = 587;
    $mail->CharSet    = 'UTF-8';

    $mail->setFrom('eleonormilliones003@gmail.com', 'CloudMind AI');
    $mail->addAddress($recipientEmail);
    if (!empty($senderEmail) && filter_var($senderEmail, FILTER_VALIDATE_EMAIL)) {
        $mail->addReplyTo($senderEmail);
    }

    $mail->isHTML(true);
    $mail->Subject = "{$senderEmail} shared \"{$fileName}\" with you on CloudMind AI";

    $escapedFileName = htmlspecialchars($fileName, ENT_QUOTES, 'UTF-8');
    $escapedSender   = htmlspecialchars($senderEmail, ENT_QUOTES, 'UTF-8');
    $escapedUrl      = htmlspecialchars($shareUrl, ENT_QUOTES, 'UTF-8');
    $escapedPerm     = htmlspecialchars(ucfirst($permission), ENT_QUOTES, 'UTF-8');

    $htmlBody = <<<HTML
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; margin: 0; padding: 24px; color: #1e293b; }
    .card { max-width: 560px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05); }
    .header { background: linear-gradient(135deg, #2563eb, #1d4ed8); padding: 28px; text-align: center; color: #ffffff; }
    .header h1 { margin: 0; font-size: 22px; font-weight: 700; }
    .body { padding: 32px 28px; }
    .info-box { background: #f1f5f9; border-radius: 12px; padding: 16px; margin: 20px 0; border-left: 4px solid #2563eb; }
    .file-name { font-weight: 600; font-size: 16px; color: #0f172a; margin-bottom: 4px; }
    .perm-badge { display: inline-block; background: #dbeafe; color: #1e40af; font-size: 12px; font-weight: 600; padding: 2px 8px; border-radius: 6px; }
    .btn { display: inline-block; background: #2563eb; color: #ffffff !important; padding: 12px 28px; font-size: 14px; font-weight: 600; text-decoration: none; border-radius: 10px; margin-top: 16px; text-align: center; }
    .footer { padding: 20px 28px; background: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <h1>CloudMind AI</h1>
    </div>
    <div class="body">
      <h2 style="font-size: 18px; margin-top: 0; color: #0f172a;">File Shared with You</h2>
      <p style="font-size: 14px; color: #475569; line-height: 1.5;">
        <strong>{$escapedSender}</strong> has shared a file with you on CloudMind AI:
      </p>
      <div class="info-box">
        <div class="file-name">&#128196; {$escapedFileName}</div>
        <div>Access Level: <span class="perm-badge">{$escapedPerm}</span></div>
      </div>
      <p style="font-size: 14px; color: #475569;">
        Click the button below to view or download this file directly in CloudMind:
      </p>
      <div style="text-align: center; margin: 24px 0;">
        <a href="{$escapedUrl}" class="btn" target="_blank">Open File in CloudMind</a>
      </div>
      <p style="font-size: 12px; color: #94a3b8; word-break: break-all;">
        Or open this link: <a href="{$escapedUrl}" style="color: #2563eb;">{$escapedUrl}</a>
      </p>
    </div>
    <div class="footer">
      This is an automated notification from CloudMind AI.
    </div>
  </div>
</body>
</html>
HTML;

    $mail->Body    = $htmlBody;
    $mail->AltBody = "{$senderEmail} shared \"{$fileName}\" with you on CloudMind AI ({$permission} access).\n\nAccess it here:\n{$shareUrl}";

    $mail->send();
    echo json_encode(['success' => true, 'message' => "Email sent successfully to {$recipientEmail}."]);
} catch (Exception $e) {
    if (php_sapi_name() !== 'cli') {
        http_response_code(500);
    }
    echo json_encode(['success' => false, 'error' => $mail->ErrorInfo ?: $e->getMessage()]);
    exit(1);
} catch (Throwable $e) {
    if (php_sapi_name() !== 'cli') {
        http_response_code(500);
    }
    echo json_encode(['success' => false, 'error' => $e->getMessage()]);
    exit(1);
}