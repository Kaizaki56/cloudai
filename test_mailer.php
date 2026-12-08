<?php
require_once __DIR__ . '/PHPMailer/PHPMailer-master/src/Exception.php';
require_once __DIR__ . '/PHPMailer/PHPMailer-master/src/PHPMailer.php';
require_once __DIR__ . '/PHPMailer/PHPMailer-master/src/SMTP.php';

use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

$mail = new PHPMailer(true);

try {
    $mail->isSMTP();
    $mail->Host       = 'smtp.gmail.com';
    $mail->SMTPAuth   = true;
    $mail->Username   = 'eleonormilliones003@gmail.com';
    $mail->Password   = 'vokp ehnj kxor ekdt';
    $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
    $mail->Port       = 587;

    $mail->setFrom('eleonormilliones003@gmail.com', 'CloudMind AI');
    $mail->addAddress('irvinfortich33@gmail.com');

    $mail->isHTML(true);
    $mail->Subject = 'CloudMind AI - PHPMailer Test';
    $mail->Body    = '<h3>Hello!</h3><p>This is a test notification from CloudMind AI using PHPMailer.</p>';

    $mail->send();
    echo "EMAIL_SENT_SUCCESSFULLY\n";
} catch (Exception $e) {
    echo "MAIL_ERROR: " . $mail->ErrorInfo . "\n";
} catch (Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
}
