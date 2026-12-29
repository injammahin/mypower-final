<?php

namespace App\Support;

use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

/**
 * SSLCommerz. The store ID and password come from Settings > Payment. Until they are filled in, checkout shows a
 * practice payment window and orders are marked as practice payments.
 */
class Gateway
{
    public static function config(): array
    {
        $g = Rec::setting('gateway', ['mode' => 'practice', 'storeId' => '', 'password' => '']);
        $g['password'] = $g['password'] ? Crypt::decryptString($g['password']) : '';
        if (! $g['storeId'] || ! $g['password']) {
            $g['mode'] = 'practice';
        }

        return $g;
    }

    private static function host(array $g): string
    {
        return $g['mode'] === 'live' ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';
    }

    /** The address of the payment page for an order. */
    public static function start(array $o): string
    {
        $g = self::config();
        $back = rtrim(config('app.url'), '/').'/api/pay';
        $a = $o['address'] ?? [];
        // SSLCommerz needs a new transaction number for every try.
        $res = Http::asForm()->timeout(20)->post(self::host($g).'/gwprocess/v4/api.php', [
            'store_id' => $g['storeId'], 'store_passwd' => $g['password'], 'total_amount' => $o['totals']['total'], 'currency' => 'BDT',
            'tran_id' => $o['no'].'~'.Rec::uid(), 'value_a' => $o['no'],
            'success_url' => "$back/success", 'fail_url' => "$back/fail", 'cancel_url' => "$back/cancel", 'ipn_url' => "$back/ipn",
            'cus_name' => $o['customer']['name'], 'cus_email' => $o['customer']['email'] ?: (Rec::setting('settings')['email'] ?? 'info@example.com'), 'cus_phone' => $o['customer']['mobile'],
            'cus_add1' => $a['line'] ?? 'Pickup', 'cus_city' => $a['district'] ?? 'Dhaka', 'cus_country' => 'Bangladesh', 'cus_postcode' => ($a['postcode'] ?? '') ?: '1000',
            'shipping_method' => 'NO', 'num_of_item' => count($o['items']), 'product_name' => mb_substr(implode(', ', array_map(fn ($i) => $i['name']['en'], $o['items'])), 0, 250),
            'product_category' => 'Shop', 'product_profile' => 'general',
            ...($o['payment']['method'] === 'emi' ? ['emi_option' => 1, 'emi_selected_inst' => $o['payment']['months'], 'emi_max_inst_option' => $o['payment']['months'], 'emi_allow_only' => 1] : ['emi_option' => 0]),
        ])->json();
        if (($res['status'] ?? '') !== 'SUCCESS' || empty($res['GatewayPageURL'])) {
            logger()->warning('SSLCommerz did not start', ['order' => $o['no'], 'reason' => $res['failedreason'] ?? 'no answer']);
            Clean::fail('The payment page did not open. Please try again, or call us.', ['code' => 'gateway'], 502);
        }

        return $res['GatewayPageURL'];
    }

    /** Asks SSLCommerz itself whether the payment is real. Nothing the browser sends is trusted. */
    public static function confirm(string $valId): ?array
    {
        $g = self::config();
        if ($g['mode'] === 'practice' || ! $valId) {
            return null;
        }
        $r = Http::timeout(20)->get(self::host($g).'/validator/api/validationserverAPI.php', ['val_id' => $valId, 'store_id' => $g['storeId'], 'store_passwd' => $g['password'], 'format' => 'json'])->json();
        if (! in_array($r['status'] ?? '', ['VALID', 'VALIDATED'], true) || ($r['currency_type'] ?? '') !== 'BDT' || (string) ($r['risk_level'] ?? '0') === '1') {
            return null;
        }

        return self::markPaid(explode('~', $r['tran_id'])[0], (float) $r['currency_amount'], trim('SSLCommerz '.($r['card_type'] ?? '')), $r['bank_tran_id'] ?: $r['tran_id']);
    }

    public static function markPaid(string $no, float $amount, string $method, string $ref): ?array
    {
        return DB::transaction(function () use ($no, $amount, $method, $ref) {
            $o = Rec::find('orders', $no, true);
            if (! $o || $amount + 0.01 < $o['totals']['total']) {
                return null;
            }
            if (in_array($ref, array_column($o['payment']['log'] ?? [], 'ref'), true)) {
                return $o; // the same payment reported twice
            }
            array_unshift($o['payment']['log'], ['at' => Rec::now(), 'type' => 'received', 'amount' => $amount, 'method' => $method, 'ref' => $ref]);
            $o['payment']['status'] = 'paid';

            return Rec::put('orders', $o);
        });
    }
}
