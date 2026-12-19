-- New poll schema: users, poll members, typed questions, sessions and answers.
-- The application is not productive yet, so the old poll tables are dropped.

DROP TABLE IF EXISTS answers CASCADE;
DROP TABLE IF EXISTS questions CASCADE;
DROP TABLE IF EXISTS polls CASCADE;
DROP TABLE IF EXISTS members CASCADE;

-- People who logged in via OIDC. Kept in sync on every login (see hooks.server.ts).
CREATE TABLE users (
    id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    sub text NOT NULL UNIQUE,            -- OIDC subject of the IdP
    username text,
    name text NOT NULL,
    email text,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE polls (
    id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    owner_id integer NOT NULL REFERENCES users(id),
    title text NOT NULL,
    description text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    archived_at timestamptz              -- soft delete: hides the poll, keeps results
);
CREATE INDEX polls_owner_idx ON polls (owner_id);

-- Additional people with access to a poll (the owner is not listed here)
CREATE TABLE poll_members (
    poll_id integer NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
    user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('viewer', 'editor')),
    PRIMARY KEY (poll_id, user_id)
);
CREATE INDEX poll_members_user_idx ON poll_members (user_id);

CREATE TABLE questions (
    id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    poll_id integer NOT NULL REFERENCES polls(id) ON DELETE CASCADE,
    position integer NOT NULL,
    type text NOT NULL,
    question_text text NOT NULL,
    description text,                    -- helper text, or the body of an 'info' slide
    config jsonb NOT NULL DEFAULT '{}',  -- type specific settings, validated in the app
    solution jsonb,                      -- range for slider / number / date / time, else NULL
    CONSTRAINT questions_type_check CHECK (type IN (
        'info', 'single', 'multiple', 'ranking', 'points', 'matrix',
        'slider', 'rating', 'number', 'text', 'wordcloud', 'date', 'time'
    )),
    CONSTRAINT questions_config_is_object CHECK (jsonb_typeof(config) = 'object'),
    CONSTRAINT questions_solution_is_object CHECK (solution IS NULL OR jsonb_typeof(solution) = 'object'),
    CONSTRAINT questions_position_key UNIQUE (poll_id, position) DEFERRABLE INITIALLY DEFERRED
);

-- Choices, ranking items, matrix rows, point targets
CREATE TABLE question_options (
    id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    question_id integer NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    position integer NOT NULL,
    label text NOT NULL,
    is_correct boolean NOT NULL DEFAULT false,   -- marks right answers (single / multiple)
    CONSTRAINT question_options_position_key
        UNIQUE (question_id, position) DEFERRABLE INITIALLY DEFERRED
);

-- One run of a poll (e.g. one lecture), identified by its join code
CREATE TABLE poll_sessions (
    id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    poll_id integer NOT NULL REFERENCES polls(id),
    created_by integer NOT NULL REFERENCES users(id),  -- host, implicitly a moderator
    join_code text NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL      -- joining is possible until then
);
CREATE INDEX poll_sessions_poll_idx ON poll_sessions (poll_id);
CREATE INDEX poll_sessions_creator_idx ON poll_sessions (created_by);

-- Additional moderators of one session (any account, no poll access needed)
CREATE TABLE session_moderators (
    session_id integer NOT NULL REFERENCES poll_sessions(id) ON DELETE CASCADE,
    user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (session_id, user_id)
);
CREATE INDEX session_moderators_user_idx ON session_moderators (user_id);

-- "Voter X answered question Y in session Z" (at most once).
-- voter_key is the random cookie token of an anonymous participant.
CREATE TABLE answers (
    id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    session_id integer NOT NULL REFERENCES poll_sessions(id) ON DELETE CASCADE,
    question_id integer NOT NULL REFERENCES questions(id),
    voter_key text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (session_id, question_id, voter_key)
);
CREATE INDEX answers_question_idx ON answers (question_id);

-- The content of an answer: 1..n rows, each with an option and/or one typed value
CREATE TABLE answer_values (
    id integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
    answer_id integer NOT NULL REFERENCES answers(id) ON DELETE CASCADE,
    option_id integer REFERENCES question_options(id),
    position smallint,                   -- rank for 'ranking'
    value_number numeric,
    value_text text,
    value_date date,
    value_time time,
    CONSTRAINT answer_values_one_scalar CHECK (
        num_nonnulls(value_number, value_text, value_date, value_time) <= 1
    ),
    CONSTRAINT answer_values_not_empty CHECK (
        num_nonnulls(option_id, value_number, value_text, value_date, value_time) >= 1
    ),
    CONSTRAINT answer_values_option_key UNIQUE (answer_id, option_id),
    CONSTRAINT answer_values_position_key UNIQUE (answer_id, position)
);
CREATE INDEX answer_values_option_idx ON answer_values (option_id);
