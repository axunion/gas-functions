# sendToLine_ セットアップガイド

LINE Messaging API のプッシュメッセージで、グループにテキストを送信するための準備手順と使用例です。

## 1. チャネルの準備とトークンの発行

Messaging API チャネルは LINE Developers コンソールから直接作成できません。LINE 公式アカウントを作成し、そこで Messaging API を有効にします。

1. [LINE Official Account Manager](https://manager.line.biz/) で LINE 公式アカウントを作成する（日本では、ビジネスマネージャーとの接続が必須）
2. 「設定」→「Messaging API」で Messaging API を有効にし、プロバイダーを選択する（**後から変更も連携解除もできない**）
3. 「設定」→「アカウント設定」で、グループ・複数人トークへの参加を許可する（既定では無効で、許可するまでグループに招待できない）
4. [LINE Developers コンソール](https://developers.line.biz/console/)で、作成されたチャネルの「Messaging API設定」タブを開き、**チャネルアクセストークン（長期）** を発行する

長期のトークンには有効期限がありません。漏洩が疑われる場合は、同じタブで再発行し、3 章で保存する `LINE_CHANNEL_ACCESS_TOKEN` も更新してください。

## 2. グループ ID の取得

グループ ID は、グループで発生したイベントの Webhook から取得します。受信用の Web アプリは一時的に公開するため、専用の GAS プロジェクトを新しく作ります。

1. 新しい GAS プロジェクトに次のコードを貼り付ける

   ```javascript
   function doPost(e) {
     const events = JSON.parse(e.postData.contents).events;
     for (const event of events) {
       if (event.source.type === "group") {
         PropertiesService.getScriptProperties().setProperty(
           "LINE_GROUP_ID",
           event.source.groupId,
         );
       }
     }
     return ContentService.createTextOutput("OK");
   }
   ```

2. 「デプロイ」→「新しいデプロイ」で「ウェブアプリ」を選び、実行ユーザーを「自分」、アクセスできるユーザーを「全員」にしてデプロイする
3. LINE Developers コンソールの「Messaging API設定」タブで、Webhook URL にウェブアプリの URL を設定し、「Webhookの利用」を有効にする
4. LINE 公式アカウントを対象のグループに招待し、グループで何かメッセージを送る
5. GAS エディタの「プロジェクトの設定」→「スクリプト プロパティ」で、`LINE_GROUP_ID` の値（`C` で始まる 33 文字）を控える
6. 「Webhookの利用」を無効にし、「デプロイを管理」からデプロイをアーカイブする

Webhook URL の「検証」は失敗することがあります。GAS の応答がリダイレクトになり、LINE が求めるステータスコード 200 にならないためです。`LINE_GROUP_ID` が保存されていれば問題ありません。

> **注意:** この `doPost` は ID の取得専用です。GAS の Web アプリはリクエストヘッダーを読めないため、LINE の署名（`x-line-signature`）を検証できず、誰からのリクエストでも受け付けます。取得後は必ず手順 6 を行ってください。

## 3. GAS での使用例

先に `src/sendToLine.ts` を、[gas-template](https://github.com/axunion/gas-template) から作ったプロジェクトの `src/` にそのままコピーします（それ以外のプロジェクトでは [README の Usage](../README.md#usage) を参照）。

`sendToLine_` を使うプロジェクトのスクリプト プロパティに、次の 2 つを保存します。トークンはコードに直接書かないでください。

- `LINE_CHANNEL_ACCESS_TOKEN`: 1 章で発行したトークン
- `LINE_TARGET_ID`: 2 章で控えたグループ ID

次のコードは、コピーした `sendToLine_` を呼び出す例です。用途に合わせて書き換えてください。

```ts
import { sendToLine_ } from "./sendToLine";

function notifyLine() {
  const { LINE_CHANNEL_ACCESS_TOKEN, LINE_TARGET_ID } =
    PropertiesService.getScriptProperties().getProperties();

  if (!LINE_CHANNEL_ACCESS_TOKEN || !LINE_TARGET_ID) {
    throw new Error("Invalid script properties.");
  }

  sendToLine_({
    channelAccessToken: LINE_CHANNEL_ACCESS_TOKEN,
    targetId: LINE_TARGET_ID,
    text: "タスクが完了しました",
  });
}
```

## 4. 無料プランの送信上限

無料のコミュニケーションプランで送信できるのは月 **200 通**までです。上限を超える送信はエラーになります。

通数は、送信 1 回ごとに送信先の人数分を数えます。10 人のグループに 1 回送ると 10 通です。ブロック中のユーザーなど、実際に届かない相手は数えません。

最新の料金は[料金プラン](https://www.lycbiz.com/jp/service/line-official-account/plan/)を参照してください。
