-- キャリアアップ助成金管理アプリ用テーブル
-- Supabaseダッシュボードの「SQL Editor」で実行してください

-- 1. 案件テーブル
CREATE TABLE IF NOT EXISTS cases (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  company_name TEXT NOT NULL,
  employee_name TEXT NOT NULL,
  conversion_date DATE NOT NULL,
  before_salary NUMERIC NOT NULL,
  after_salary NUMERIC NOT NULL,
  salary_payment_day INTEGER NOT NULL,
  salary_payment_type TEXT NOT NULL CHECK (salary_payment_type IN ('current', 'next')),
  six_month_salary_date DATE NOT NULL,
  application_start_date DATE NOT NULL,
  deadline_date DATE NOT NULL,
  increase_rate NUMERIC NOT NULL,
  status TEXT NOT NULL DEFAULT '未申請' CHECK (status IN ('未申請', '申請中', '申請済', '承認済', '不承認')),
  memo TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- 2. インデックス作成（検索高速化）
CREATE INDEX IF NOT EXISTS cases_user_id_idx ON cases(user_id);
CREATE INDEX IF NOT EXISTS cases_status_idx ON cases(status);
CREATE INDEX IF NOT EXISTS cases_deadline_date_idx ON cases(deadline_date);

-- 3. Row Level Security (RLS) を有効化
ALTER TABLE cases ENABLE ROW LEVEL SECURITY;

-- 4. ポリシー: ユーザーは自分のデータのみ閲覧可能
CREATE POLICY "Users can view their own cases"
  ON cases FOR SELECT
  USING (auth.uid() = user_id);

-- 5. ポリシー: ユーザーは自分のデータのみ挿入可能
CREATE POLICY "Users can insert their own cases"
  ON cases FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- 6. ポリシー: ユーザーは自分のデータのみ更新可能
CREATE POLICY "Users can update their own cases"
  ON cases FOR UPDATE
  USING (auth.uid() = user_id);

-- 7. ポリシー: ユーザーは自分のデータのみ削除可能
CREATE POLICY "Users can delete their own cases"
  ON cases FOR DELETE
  USING (auth.uid() = user_id);

-- 8. 更新日時の自動更新トリガー
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc'::text, NOW());
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_cases_updated_at BEFORE UPDATE ON cases
  FOR EACH ROW EXECUTE PROCEDURE update_updated_at_column();

-- 完了！
-- 次のステップ: Supabaseの「Settings」→「API」からAPIキーを取得してください
