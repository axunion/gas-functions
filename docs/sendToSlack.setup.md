# sendToSlack_ セットアップガイド

Slack の `chat.postMessage` API でチャンネルにメッセージを送信するための準備手順と使用例です。

## 1. Slack アプリの作成

1. [Slack API: Your Apps](https://api.slack.com/apps) を開き、**Create New App** をクリックする
2. **Pick features** を選び、**Continue** をクリックする
3. アプリ名を入力し、対象のワークスペースを選択する
4. 確認ページまで **Continue** で進み、**Create** をクリックする（スコープ未設定の警告が出たら **Create Anyway**）

## 2. 権限の設定とトークンの取得

1. サイドバーの **OAuth & Permissions** を開く
2. **Scopes** > **Bot Token Scopes** に `chat:write` を追加する（送信だけなら他のスコープは不要）
3. ページ上部の **Install to Workspace** をクリックし、承認する
4. **OAuth Tokens** に表示されるボットのトークン（`xoxb-...`）をコピーする

## 3. チャンネルの準備

1. 対象のチャンネルで `/invite @ボット名` を実行し、ボットを招待する
2. チャンネル名を右クリックして **チャンネル詳細を表示** を選び、最下部の **チャンネル ID**（例: `C1234567890`）をコピーする

招待していないチャンネルに送信すると、`not_in_channel` または `channel_not_found` エラーになります。

## 4. GAS での使用例

先に `src/sendToSlack.ts` を、[gas-template](https://github.com/axunion/gas-template) から作ったプロジェクトの `src/` にそのままコピーします（それ以外のプロジェクトでは [README の Usage](../README.md#usage) を参照）。

GAS エディタの「プロジェクトの設定」→「スクリプト プロパティ」に、トークンを `SLACK_BOT_TOKEN` として保存します。トークンはコードに直接書かないでください。

次のコードは、コピーした `sendToSlack_` を呼び出す例です。用途に合わせて書き換えてください。

```ts
import { sendToSlack_ } from "./sendToSlack";

function notifySlack() {
  const { SLACK_BOT_TOKEN } =
    PropertiesService.getScriptProperties().getProperties();

  if (!SLACK_BOT_TOKEN) {
    throw new Error("Invalid script properties.");
  }

  sendToSlack_({
    token: SLACK_BOT_TOKEN,
    channel: "C1234567890",
    text: "タスクが完了しました",
  });
}
```

`text` 内のメンション（`<!channel>`）やリンク（`<url|label>`）の記法は、既定で無効化されます。使う場合だけ `allowMarkup: true` を指定し、外部からの入力を含む文章には使わないでください。
