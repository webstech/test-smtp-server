/**
 * JS Module version of index.ts for testing.
 *
 * Changes to tests in index.ts should also be done here to ensure comerage.
 *
 *
 * This should be run using npm to make the package.json values
 * available as env vars.
 */

import { Command } from "commander";
import assert from 'node:assert';
import { test } from 'node:test';
import { createTransport } from "nodemailer";
import { testSmtpServer } from "../build/lib/test-smtp-server.js";

const commander = new Command();

commander
  .version(process.env.npm_package_version || "1.0.0")
  .usage("[options]")
  .description(`Run tests for ${process.env.npm_package_name}`)
  .option("--debug", "Trace extra scum messages")
  .option("--port <number>", "port to use for SMTP server.", undefined)
  .option("--host <host>", "SMTP server host name or IP address.", "localhost")
  .parse(process.argv);

const commandOptions = commander.opts();

const serverOptions = {};

let debugLog = () => {};

if (commandOptions.debug) {
  serverOptions.debug = console.log;
  debugLog = console.log;
}

void test("Send some emails", async () => {
  const smtpserver = new testSmtpServer(serverOptions);
  smtpserver.startServer();         // start listening

  const smtpOptions = {
    smtpUser: "from@example.com",
    smtpPass: "secrets",
    smtpHost: commandOptions.host,
    smtpPort: commandOptions.port || smtpserver.getPort(),
  };

  const email = {
    from: smtpOptions.smtpUser,
    to: "someone@server.com",
    subject: "first test",
    text: "Check it out!",
  };

  const messageId = [];   // for validation

  messageId.push(await sendMail(email, smtpOptions));

  email.subject = "second test";
  messageId.push(await sendMail(email, smtpOptions));

  const mails = smtpserver.getEmails();

  // validate/dump emails
  assert.strictEqual(mails.length, 2);

  let entry = 0;

  for (const mail of mails) {
    debugLog(`Checking mail entry <${entry}>`);
    debugLog(mail.envelope);
    const parsed = await mail.getParsed();

    assert.strictEqual(parsed.messageId, messageId.at(entry));

    debugLog(JSON.stringify(parsed, null, 2));
    entry++;
  }

  smtpserver.stopServer();          // terminate server
});

void test("Test good debug", async () => {
  const smtpserver = new testSmtpServer({ debug: console.log });
  smtpserver.startServer();         // start listening

  smtpserver.stopServer();          // terminate server
});

void test("Test bad debug", async () => {
  const checker = (debugFlag) => {
    const smtpserver = new testSmtpServer({ debug: debugFlag });
    smtpserver.startServer();         // start listening

    smtpserver.stopServer();          // terminate server
  };

  // false does not fail because it is the same as not specifying the `debug` option
  assert.doesNotThrow( () => {checker( false )}, /debug nust be a function/ );
  assert.throws( () => {checker( true )}, /debug nust be a function/ );
});

/**
 * Send an email via nodemailer.
 *
 * @param mail document with an email to send
 * @param smtpOptions possible host/port/user info
 * @returns message id
 */
async function sendMail(mail, smtpOptions) {
  const transportOpts = {
    auth: {
      pass: smtpOptions.smtpPass,
      user: smtpOptions.smtpUser,
    },
    port: smtpOptions.smtpPort,
    host: smtpOptions.smtpHost,
    secure: true,
    tls: {
      rejectUnauthorized: false,
    },
  };

  return new Promise((resolve, reject) => {
    const transporter = createTransport(transportOpts);

    transporter.sendMail(mail, (error, info) => {
      if (error) {
        reject(error);
      } else {
        resolve(info.messageId);
      }
    });
  });
}
