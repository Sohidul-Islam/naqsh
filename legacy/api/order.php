<?php
// NAQSH order endpoint for PHP / cPanel hosting. Same job as netlify/functions/order.mjs:
// validates the order, then notifies you on Telegram (and optionally by email).
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
function out($status, $arr) { http_response_code($status); echo json_encode($arr); exit; }
function len_($s) { return function_exists('mb_strlen') ? mb_strlen($s) : strlen(utf8_decode($s)); }
function cut_($s, $n) { return function_exists('mb_substr') ? mb_substr($s, 0, $n) : substr($s, 0, $n); }
function clean($v, $n = 200) { $v = preg_replace('/[\x00-\x1f]+/', ' ', (string)($v ?? '')); return cut_(trim($v), $n); }
function bdt($n) { return "\u{09F3}" . number_format((float)$n); }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['ok' => false, 'error' => 'POST only']);
$cfgFile = __DIR__ . '/config.php';
if (!file_exists($cfgFile)) out(500, ['ok' => false, 'error' => 'Not configured']);
$cfg = require $cfgFile;
if (!empty($cfg['allowed_origin']) && !empty($_SERVER['HTTP_ORIGIN']) && $_SERVER['HTTP_ORIGIN'] !== $cfg['allowed_origin']) out(403, ['ok' => false, 'error' => 'Forbidden']);
$raw = file_get_contents('php://input');
if (strlen($raw) > 20000) out(413, ['ok' => false, 'error' => 'Too large']);
$o = json_decode($raw, true);
if (!is_array($o)) out(400, ['ok' => false, 'error' => 'Bad request']);

$PHONE = '/^(?:\+?88)?01[3-9]\d{8}$/';
$PAY = ['cod' => 'Cash on Delivery', 'bkash' => 'bKash', 'nagad' => 'Nagad', 'rocket' => 'Rocket', 'upay' => 'Upay'];
$name = clean($o['name'] ?? '', 80); $phone = clean($o['phone'] ?? '', 20); $address = clean($o['address'] ?? '', 300); $note = clean($o['note'] ?? '', 200);
$pay = clean($o['pay'] ?? '', 10); $areaKey = $o['area'] ?? '';
$area = $areaKey === 'dhaka' ? 'Inside Dhaka' : ($areaKey === 'out' ? 'Outside Dhaka' : '');
$id = clean($o['id'] ?? '', 20);
if (len_($name) < 2 || !preg_match($PHONE, preg_replace('/[\s-]/', '', $phone)) || len_($address) < 8 || !$area || !isset($PAY[$pay])) out(400, ['ok' => false, 'error' => 'Missing or invalid details']);
if (!preg_match('/^NQ\d{6}-\d{4}$/', $id)) out(400, ['ok' => false, 'error' => 'Bad order id']);
$sender = clean($o['sender'] ?? '', 20); $trx = strtoupper(clean($o['trx'] ?? '', 20));
if ($pay !== 'cod' && (!preg_match($PHONE, preg_replace('/[\s-]/', '', $sender)) || !preg_match('/^[A-Z0-9]{6,20}$/', $trx))) out(400, ['ok' => false, 'error' => 'Payment details missing']);
$items = $o['lines'] ?? null;
if (!is_array($items) || count($items) < 1 || count($items) > 20) out(400, ['ok' => false, 'error' => 'No items']);
$sub = 0; $lines = [];
foreach ($items as $l) {
  $qty = (int)($l['qty'] ?? 0); $price = (float)($l['price'] ?? -1);
  if ($qty < 1 || $qty > 20 || $price < 0 || $price > 200000) out(400, ['ok' => false, 'error' => 'Bad item']);
  $sub += $qty * $price;
  $lines[] = "\u{2022} " . clean($l['name'] ?? '', 60) . ' (' . clean($l['size'] ?? '', 6) . ") \u{00D7} $qty = " . bdt($qty * $price);
}
$delivery = (float)($o['delivery'] ?? -1);
if ($delivery < 0 || $delivery > 1000) out(400, ['ok' => false, 'error' => 'Bad delivery fee']);
$total = $sub + $delivery;
$parts = ["\u{1F6CD} NEW ORDER $id", "\u{1F464} $name, $phone", "\u{1F4CD} $address ($area)", '', ...$lines, 'Subtotal ' . bdt($sub) . ' + Delivery ' . bdt($delivery), "\u{1F4B0} TOTAL " . bdt($total)];
$parts[] = $pay === 'cod'
  ? "\u{1F4B5} Cash on Delivery: collect " . bdt($total)
  : "\u{1F4B3} {$PAY[$pay]}: paid from $sender, TrxID $trx\n   \u{27A1}\u{FE0F} Check this payment in your {$PAY[$pay]} app (" . bdt($total) . ')';
if ($note !== '') $parts[] = "\u{1F4DD} $note";
if ((float)($o['total'] ?? -1) !== (float)$total) $parts[] = "\u{26A0}\u{FE0F} Total mismatch: customer page said " . bdt($o['total'] ?? 0) . ', items add up to ' . bdt($total);
$text = implode("\n", $parts);

$sent = false;
$token = $cfg['telegram_bot_token'] ?? '';
foreach (($cfg['telegram_chat_ids'] ?? []) as $chat) {
  if (!$token || !$chat) continue;
  $payload = json_encode(['chat_id' => $chat, 'text' => $text, 'disable_web_page_preview' => true]);
  $ctx = stream_context_create(['http' => ['method' => 'POST', 'header' => "Content-Type: application/json\r\n", 'content' => $payload, 'timeout' => 10, 'ignore_errors' => true]]);
  $res = @file_get_contents("https://api.telegram.org/bot$token/sendMessage", false, $ctx);
  if ($res !== false && strpos($http_response_header[0] ?? '', '200') !== false) $sent = true;
}
if (!empty($cfg['notify_email'])) {
  $sent = @mail($cfg['notify_email'], "New NAQSH order $id", $text, "Content-Type: text/plain; charset=UTF-8\r\n") || $sent;
}
if (!$sent) out(502, ['ok' => false, 'error' => 'Could not notify']);
out(200, ['ok' => true, 'id' => $id]);
