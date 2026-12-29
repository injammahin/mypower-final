<?php

namespace App\Support;

use Illuminate\Http\Exceptions\HttpResponseException;
use Symfony\Component\HtmlSanitizer\HtmlSanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

/** Makes what people type safe to store and show. */
class Clean
{
    /** Keeps the formatting of the text editor and drops scripts, styles and anything else. */
    public static function html(?string $html): string
    {
        static $s;
        if (! $html || ! str_contains($html, '<')) {
            return (string) $html;
        }
        if (! $s) {
            $c = new HtmlSanitizerConfig;
            foreach (['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'hr', 'code', 'pre'] as $tag) {
                $c = $c->allowElement($tag);
            }
            $s = new HtmlSanitizer($c->allowElement('a', ['href', 'target'])->allowElement('img', ['src', 'alt'])
                ->allowRelativeLinks()->allowRelativeMedias()->allowLinkSchemes(['https', 'http', 'mailto', 'tel'])->allowMediaSchemes(['https', 'http'])
                ->forceAttribute('a', 'rel', 'noopener noreferrer')->withMaxInputLength(200000));
        }

        return $s->sanitize($html);
    }

    /** Both languages of a formatted text. */
    public static function words(mixed $v): array
    {
        return ['en' => self::html($v['en'] ?? ''), 'bn' => self::html($v['bn'] ?? '')];
    }

    /** Refuses links such as "javascript:" anywhere in a record. */
    public static function links(array $data): void
    {
        array_walk_recursive($data, function ($v, $k) {
            if (is_string($v) && in_array($k, ['link', 'website', 'url', 'to', 'video', 'src', 'photo', 'image', 'logo', 'licenseUrl', 'facebook', 'instagram', 'youtube', 'tiktok'], true) && ! self::safeLink($v)) {
                self::fail('Start links with / or https://');
            }
        });
    }

    public static function safeLink(string $v): bool
    {
        return $v === '' || (bool) preg_match('~^(/(?!/)|https?://|mailto:|tel:)~i', $v);
    }

    public static function mobile(?string $v): ?string
    {
        $v = strtr((string) $v, ['০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4', '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9']);
        $v = preg_replace(['/\D/', '/^(00)?88/'], '', $v);

        return preg_match('/^01[3-9]\d{8}$/', $v) ? $v : null;
    }

    public static function text(mixed $v, int $max = 500): string
    {
        return mb_substr(trim(is_scalar($v) ? (string) $v : ''), 0, $max);
    }

    /** Stops the request and rolls back. The website shows `error` to the person. */
    public static function fail(string $message, array $more = [], int $status = 422): never
    {
        throw new HttpResponseException(response()->json(['error' => $message, ...$more], $status));
    }
}
