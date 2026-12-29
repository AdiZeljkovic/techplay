<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\XpService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class DiscordGiftController extends Controller
{
    private const MIN_GIFT_AMOUNT = 10;

    private const MAX_GIFT_AMOUNT = 1000;

    /**
     * Gift XP from one user to another.
     */
    public function gift(Request $request, XpService $xp)
    {
        $senderDiscordId = $request->input('sender_discord_id');
        $receiverDiscordId = $request->input('receiver_discord_id');
        $amount = (int) $request->input('amount');

        // Validate input
        if (! $senderDiscordId || ! $receiverDiscordId || $amount < self::MIN_GIFT_AMOUNT) {
            return response()->json(['message' => 'Invalid data'], 400);
        }

        if ($amount > self::MAX_GIFT_AMOUNT) {
            return response()->json(['message' => 'Maximum gift amount is '.self::MAX_GIFT_AMOUNT.' XP'], 400);
        }

        // Can't gift to yourself
        if ($senderDiscordId === $receiverDiscordId) {
            return response()->json(['message' => "You can't gift XP to yourself"], 400);
        }

        $sender = User::where('discord_id', $senderDiscordId)->first();
        $receiver = User::where('discord_id', $receiverDiscordId)->first();

        if (! $sender) {
            return response()->json(['message' => 'Your account is not linked'], 404);
        }

        if (! $receiver) {
            return response()->json(['message' => 'Recipient account is not linked'], 404);
        }

        try {
            // The balance is read under the lock that spends it. Checked
            // before the transaction, two gifts sent together both saw the
            // same balance and the sender could end below zero. Always in the
            // same order, so two people gifting each other cannot deadlock.
            $enough = DB::transaction(function () use ($sender, $receiver, $amount) {
                $held = User::whereIn('id', [$sender->id, $receiver->id])
                    ->orderBy('id')->lockForUpdate()->get()->keyBy('id');

                if ($held[$sender->id]->xp < $amount) {
                    return false;
                }

                $held[$sender->id]->decrement('xp', $amount);
                $held[$receiver->id]->increment('xp', $amount);

                return true;
            });

            $sender->refresh();
            $receiver->refresh();

            if (! $enough) {
                return response()->json(['message' => "You don't have enough XP. You have {$sender->xp} XP"], 400);
            }

            // XP that moved takes the rank with it, on both sides.
            $xp->refreshRank($sender);
            $xp->refreshRank($receiver);

            Log::info('XP Gift', [
                'sender' => $sender->username,
                'receiver' => $receiver->username,
                'amount' => $amount,
            ]);

            return response()->json([
                'message' => 'Gift successful',
                'sender_new_xp' => $sender->xp,
                'receiver_new_xp' => $receiver->xp,
            ]);
        } catch (\Exception $e) {
            Log::error('XP Gift failed', ['error' => $e->getMessage()]);

            return response()->json(['message' => 'Gift failed'], 500);
        }
    }
}
