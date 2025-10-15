const queueUrl =
        "https://sqs.ap-southeast-2.amazonaws.com/901444280953/manny-inhwa-transcode-queue";
      await sqsClient.send(
        new SendMessageCommand({
          QueueUrl: queueUrl,
          MessageBody: JSON.stringify({ videoId, taskType: "extract-audio" }),
        })
      );




   

   // Receive a message from the queue
   const receiveCommand = new SQS.ReceiveMessageCommand({
      MaxNumberOfMessages: 1,
      QueueUrl: sqsQueueUrl,
      WaitTimeSeconds: 20, // how long to wait for a message before returning if none.
      VisibilityTimeout: 20, // overrides the default for the queue?
   });

   const receiveResponse = await client.send(receiveCommand);
   console.log("Receiving a message", receiveResponse);

   // If there are no messages then you'll still get a result back.
   Messages = receiveResponse.Messages;
   if (!Messages) {
      console.log("No messages");
      return;
   }

   // Retrieve the first message from the body
   console.log("Message contents:", Messages[0].Body);

   // Delete the message after dealt with.
   const deleteCommand = new SQS.DeleteMessageCommand({
      QueueUrl: sqsQueueUrl,
      ReceiptHandle: Messages[0].ReceiptHandle,
   });
   const deleteResponse = await client.send(deleteCommand);
   console.log("Deleting the message", deleteResponse);













const express = require('express')
const ffmpeg = require('fluent-ffmpeg')
const S3 = require("@aws-sdk/client-s3");
const S3Presigner = require("@aws-sdk/s3-request-presigner");
const { Upload } = require("@aws-sdk/lib-storage")
const { PassThrough } = require('stream');
const { DeleteObjectCommand } = require("@aws-sdk/client-s3");

//Default
const app = express ();
app.use(express.static('client'));
app.use(express.json()) // For parsing json

//AWS
const bucketName = 'n10851879-test'
s3Client = new S3.S3Client({ region: 'ap-southeast-2'})

app.post('/upload', async (req,res)=>{
    // Return Upload Presigned URL
    const {filename} = req.body
    //const {filename, contentType} = req.body
    try {
        const command = new S3.PutObjectCommand({
                Bucket: bucketName,
                Key: filename,
                //ContentType: contentType
            });
        const presignedURL = await S3Presigner.getSignedUrl(s3Client, command, {expiresIn: 3600} );
        console.log(presignedURL);
        //console.log("Received:", filename, contentType);
        res.json({url :presignedURL})
    } catch (err) {
        console.log(err);
    }
})

// Transcode the video from S3
app.post('/transcode', async (req,res) =>{
    const {filename} = req.body
    let transcodedkey = `transcoded${filename}`
    let response

    // Create and send a command to read an object, Download the video from S3
    try {
        response = await s3Client.send(
            new S3.GetObjectCommand({
                Bucket: bucketName,
                Key: filename,
            }))
    const video = response.Body
    const videostream = new PassThrough()

    //Creating Upload, uploading mp4 video
    const uploads3 = new Upload({
        client: s3Client,
        params: {
            Bucket: bucketName,
            Key:transcodedkey,
            Body: videostream,
            ContentType: 'video/mp4'
        }
    })

    // Transcoding Using FFMPEG
    ffmpeg(video)
    .outputOptions('-movflags frag_keyframe+empty_moov') // Used because MP4 does not work well with streams
    .videoCodec('libx264')
    .format('mp4')
    .on('error', (err) => {
    console.error('Error:', err.message);
    res.status(500).send("Transcoding Failed :(")
    return;
    })
    .pipe(videostream, {end: true})

    // Start Uploading
    await uploads3.done()

    // Create a pre-signed URL for reading an object
    const command = new S3.GetObjectCommand({
            Bucket: bucketName,
            Key: transcodedkey,
            ResponseContentDisposition: 'attachment; filename="transcodedvideo.mp4"', // Used for directly downloading from presigned URL
        });
    const downloadpresignedURL = await S3Presigner.getSignedUrl(s3Client, command, {expiresIn: 3600} );
    res.json({url :downloadpresignedURL})

    // Delete Original Video    
    const data = await s3Client.send(new DeleteObjectCommand({
        Bucket: bucketName,
        Key: filename
    }));
    console.log("Success. Object deleted.", data);
    // Delete Original Video 

    }catch (err) {
        console.log(err);
    }
})

     

const PORT = 3000
app.listen(PORT, ()=>{
    console.log("Server listening on PORT:", PORT)
})
