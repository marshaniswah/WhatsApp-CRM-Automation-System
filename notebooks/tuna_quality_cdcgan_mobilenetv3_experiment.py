# %% [markdown]
# # Thesis Experiment Notebook
#
# **Research title**  
# Pengembangan Sistem Identifikasi Tingkat Kualitas Daging Tuna Berbasis Deep Learning Menggunakan cDCGAN dan MobileNetV3
#
# **Goal**  
# Analyze the contribution of cDCGAN synthetic augmentation to MobileNetV3 classification performance for tuna quality grading: Grade A, Grade B, Grade C.
#
# **Experiment scenarios**
# - S1: MobileNetV3 with original data only.
# - S2: MobileNetV3 with conventional RGB augmentation.
# - S3: MobileNetV3 with original data + cDCGAN synthetic data.
# - S4: MobileNetV3 with original data + conventional augmentation + cDCGAN synthetic data.
#
# **Synthetic proportions**
# - 25% of training data per class.
# - 50% of training data per class.
# - 100% of training data per class.
#
# **Important rules**
# - Split original dataset first into 60% train, 20% validation, and 20% test.
# - Test set contains real/original images only.
# - Augmentation and synthetic images are added only to the training set.
# - MobileNetV3 uses ImageNet pretrained weights and input size 224 x 224.
# - cDCGAN is evaluated by visual comparison, FID if possible, and downstream classifier performance, not by confusion matrix.

# %% [markdown]
# ## 1. Environment Setup

# %%
import os
import gc
import json
import math
import random
import shutil
import time
import warnings
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
import tensorflow as tf

from PIL import Image
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split

warnings.filterwarnings("ignore")
print("TensorFlow:", tf.__version__)
print("GPU devices:", tf.config.list_physical_devices("GPU"))

# %% [markdown]
# ## 2. Configuration
# Adjust `DATASET_DIR` to your Kaggle or Colab dataset path. The dataset is expected to have one subfolder per class.
#
# Example:
# ```
# /kaggle/input/tuna-quality-dataset/
#   Grade A/
#   Grade B/
#   Grade C/
# ```

# %%
SEED = 42
random.seed(SEED)
np.random.seed(SEED)
tf.random.set_seed(SEED)

# Kaggle example: Path("/kaggle/input/tuna-quality-dataset")
# Colab example: Path("/content/drive/MyDrive/tuna-quality-dataset")
IS_KAGGLE = Path("/kaggle/input").exists()
DATASET_DIR = Path("/kaggle/input/tuna-quality-dataset") if IS_KAGGLE else Path("/content/tuna-quality-dataset")
OUTPUT_DIR = Path("/kaggle/working/tuna_thesis_outputs") if IS_KAGGLE else Path("/content/tuna_thesis_outputs")

CLASS_NAMES = ["Grade A", "Grade B", "Grade C"]
CLASS_TO_ID = {name: idx for idx, name in enumerate(CLASS_NAMES)}
ID_TO_CLASS = {idx: name for name, idx in CLASS_TO_ID.items()}

IMG_SIZE = (224, 224)
GAN_IMG_SIZE = (64, 64)
CHANNELS = 3
NUM_CLASSES = len(CLASS_NAMES)

BATCH_SIZE = 32
AUTOTUNE = tf.data.AUTOTUNE

MOBILENET_EPOCHS = 30
MOBILENET_FINE_TUNE_EPOCHS = 10
MOBILENET_LR = 1e-3
MOBILENET_FINE_TUNE_LR = 1e-5

GAN_EPOCHS = 200
GAN_BATCH_SIZE = 64
NOISE_DIM = 100
GAN_LR = 2e-4
FID_SAMPLE_LIMIT_PER_CLASS = 300

SYNTHETIC_PROPORTIONS = [0.25, 0.50, 1.00]

OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
(OUTPUT_DIR / "splits").mkdir(exist_ok=True)
(OUTPUT_DIR / "models").mkdir(exist_ok=True)
(OUTPUT_DIR / "plots").mkdir(exist_ok=True)
(OUTPUT_DIR / "synthetic").mkdir(exist_ok=True)
(OUTPUT_DIR / "tables").mkdir(exist_ok=True)

print("Dataset dir:", DATASET_DIR)
print("Output dir:", OUTPUT_DIR)

# %% [markdown]
# ## 3. Dataset Indexing and Split
# The split is performed on original images first:
# - 60% training
# - 20% validation
# - 20% test
#
# The validation and test sets remain original-only.

# %%
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def collect_image_paths(dataset_dir, class_names):
    rows = []
    for class_name in class_names:
        class_dir = dataset_dir / class_name
        if not class_dir.exists():
            raise FileNotFoundError(
                f"Class folder not found: {class_dir}. "
                "Update DATASET_DIR or CLASS_NAMES."
            )
        for path in sorted(class_dir.rglob("*")):
            if path.suffix.lower() in IMAGE_EXTENSIONS:
                rows.append(
                    {
                        "filepath": str(path),
                        "class_name": class_name,
                        "label": CLASS_TO_ID[class_name],
                        "source": "real",
                    }
                )
    df = pd.DataFrame(rows)
    if df.empty:
        raise ValueError("No images found. Check DATASET_DIR and file extensions.")
    return df


all_df = collect_image_paths(DATASET_DIR, CLASS_NAMES)
print("Total images:", len(all_df))
display(all_df.groupby("class_name").size().rename("count").to_frame())

# First split: 60% train, 40% temporary.
train_df, temp_df = train_test_split(
    all_df,
    test_size=0.40,
    stratify=all_df["label"],
    random_state=SEED,
)

# Second split: temporary becomes 20% validation and 20% test.
val_df, test_df = train_test_split(
    temp_df,
    test_size=0.50,
    stratify=temp_df["label"],
    random_state=SEED,
)

train_df = train_df.reset_index(drop=True)
val_df = val_df.reset_index(drop=True)
test_df = test_df.reset_index(drop=True)

train_df.to_csv(OUTPUT_DIR / "splits" / "train_real.csv", index=False)
val_df.to_csv(OUTPUT_DIR / "splits" / "val_real.csv", index=False)
test_df.to_csv(OUTPUT_DIR / "splits" / "test_real.csv", index=False)

split_summary = (
    pd.concat(
        [
            train_df.assign(split="train"),
            val_df.assign(split="validation"),
            test_df.assign(split="test"),
        ]
    )
    .groupby(["split", "class_name"])
    .size()
    .rename("count")
    .reset_index()
)
display(split_summary)

# %% [markdown]
# ## 4. Data Loading Utilities

# %%
def decode_image(path, label, image_size=IMG_SIZE, for_gan=False):
    image_bytes = tf.io.read_file(path)
    image = tf.io.decode_image(image_bytes, channels=3, expand_animations=False)
    image = tf.image.resize(image, image_size)
    image = tf.cast(image, tf.float32)
    if for_gan:
        # cDCGAN uses tanh output, so real images are scaled to [-1, 1].
        image = (image / 127.5) - 1.0
    else:
        # MobileNetV3 in tf.keras includes preprocessing by default and expects 0-255 floats.
        image = tf.clip_by_value(image, 0.0, 255.0)
    return image, label


def make_classifier_dataset(df, batch_size=BATCH_SIZE, shuffle=False, augment=False):
    paths = df["filepath"].astype(str).values
    labels = df["label"].astype(np.int32).values
    ds = tf.data.Dataset.from_tensor_slices((paths, labels))
    if shuffle:
        ds = ds.shuffle(buffer_size=len(df), seed=SEED, reshuffle_each_iteration=True)
    ds = ds.map(lambda x, y: decode_image(x, y, IMG_SIZE, False), num_parallel_calls=AUTOTUNE)
    ds = ds.batch(batch_size)
    if augment:
        ds = ds.map(lambda x, y: (classification_augmentation(x, training=True), y), num_parallel_calls=AUTOTUNE)
    return ds.prefetch(AUTOTUNE)


def make_gan_dataset(df, batch_size=GAN_BATCH_SIZE):
    paths = df["filepath"].astype(str).values
    labels = df["label"].astype(np.int32).values
    ds = tf.data.Dataset.from_tensor_slices((paths, labels))
    ds = ds.shuffle(buffer_size=len(df), seed=SEED, reshuffle_each_iteration=True)
    ds = ds.map(lambda x, y: decode_image(x, y, GAN_IMG_SIZE, True), num_parallel_calls=AUTOTUNE)
    return ds.batch(batch_size, drop_remainder=False).prefetch(AUTOTUNE)


def show_image_grid(df, title, n=9):
    sample = df.sample(min(n, len(df)), random_state=SEED)
    cols = min(3, len(sample))
    rows = math.ceil(len(sample) / cols)
    plt.figure(figsize=(4 * cols, 4 * rows))
    for i, (_, row) in enumerate(sample.iterrows(), start=1):
        image = Image.open(row["filepath"]).convert("RGB").resize(IMG_SIZE)
        plt.subplot(rows, cols, i)
        plt.imshow(image)
        plt.title(row["class_name"])
        plt.axis("off")
    plt.suptitle(title)
    plt.tight_layout()
    plt.show()


show_image_grid(train_df, "Training Images: Real Samples")

# %% [markdown]
# ## 5. Conventional RGB Augmentation
# This augmentation is used only in S2 and S4, and only on the training pipeline.

# %%
def rgb_color_jitter_0_255(image):
    image_01 = tf.clip_by_value(image / 255.0, 0.0, 1.0)
    image_01 = tf.image.random_brightness(image_01, max_delta=0.08)
    image_01 = tf.image.random_saturation(image_01, lower=0.85, upper=1.15)
    image_01 = tf.clip_by_value(image_01, 0.0, 1.0)
    return image_01 * 255.0


classification_augmentation = tf.keras.Sequential(
    [
        tf.keras.layers.RandomFlip("horizontal"),
        tf.keras.layers.RandomRotation(0.08),
        tf.keras.layers.RandomZoom(0.10),
        tf.keras.layers.RandomTranslation(0.08, 0.08),
        tf.keras.layers.RandomContrast(0.15),
        tf.keras.layers.Lambda(rgb_color_jitter_0_255),
    ],
    name="conventional_rgb_augmentation",
)


def preview_conventional_augmentation(df, n=6):
    row = df.sample(1, random_state=SEED).iloc[0]
    raw = tf.io.read_file(row["filepath"])
    image = tf.io.decode_image(raw, channels=3, expand_animations=False)
    image = tf.image.resize(image, IMG_SIZE)
    image = tf.cast(image, tf.float32)
    image = tf.clip_by_value(image, 0.0, 255.0)

    plt.figure(figsize=(12, 6))
    for i in range(n):
        aug = classification_augmentation(tf.expand_dims(image, 0), training=True)[0]
        aug = np.clip(aug.numpy(), 0, 255).astype(np.uint8)
        plt.subplot(2, 3, i + 1)
        plt.imshow(aug)
        plt.title(f"Augmented {i + 1}")
        plt.axis("off")
    plt.suptitle(f"Conventional augmentation preview: {row['class_name']}")
    plt.tight_layout()
    plt.show()


preview_conventional_augmentation(train_df)

# %% [markdown]
# ## 6. cDCGAN Model
# The cDCGAN is trained on training images only. It is not evaluated using a confusion matrix. It is assessed through:
# - real vs synthetic visual comparison,
# - FID if possible,
# - downstream MobileNetV3 performance.
#
# For speed and stability, the cDCGAN is trained at `64 x 64`, then generated images are resized to `224 x 224` for the classifier. Increase `GAN_IMG_SIZE` if your GPU budget allows.

# %%
def build_generator(noise_dim=NOISE_DIM, num_classes=NUM_CLASSES):
    noise_input = tf.keras.Input(shape=(noise_dim,), name="noise")
    label_input = tf.keras.Input(shape=(), dtype=tf.int32, name="label")

    label_embedding = tf.keras.layers.Embedding(num_classes, noise_dim)(label_input)
    label_embedding = tf.keras.layers.Flatten()(label_embedding)
    x = tf.keras.layers.Concatenate()([noise_input, label_embedding])

    x = tf.keras.layers.Dense(4 * 4 * 512, use_bias=False)(x)
    x = tf.keras.layers.BatchNormalization()(x)
    x = tf.keras.layers.LeakyReLU(0.2)(x)
    x = tf.keras.layers.Reshape((4, 4, 512))(x)

    for filters in [256, 128, 64]:
        x = tf.keras.layers.Conv2DTranspose(filters, 4, strides=2, padding="same", use_bias=False)(x)
        x = tf.keras.layers.BatchNormalization()(x)
        x = tf.keras.layers.LeakyReLU(0.2)(x)

    image_output = tf.keras.layers.Conv2DTranspose(
        3, 4, strides=2, padding="same", activation="tanh", name="generated_image"
    )(x)
    return tf.keras.Model([noise_input, label_input], image_output, name="cDCGAN_generator")


def build_discriminator(img_size=GAN_IMG_SIZE, num_classes=NUM_CLASSES):
    image_input = tf.keras.Input(shape=(img_size[0], img_size[1], 3), name="image")
    label_input = tf.keras.Input(shape=(), dtype=tf.int32, name="label")

    label_embedding = tf.keras.layers.Embedding(num_classes, img_size[0] * img_size[1])(label_input)
    label_map = tf.keras.layers.Reshape((img_size[0], img_size[1], 1))(label_embedding)
    x = tf.keras.layers.Concatenate(axis=-1)([image_input, label_map])

    for filters in [64, 128, 256, 512]:
        x = tf.keras.layers.Conv2D(filters, 4, strides=2, padding="same")(x)
        x = tf.keras.layers.LeakyReLU(0.2)(x)
        x = tf.keras.layers.Dropout(0.30)(x)

    x = tf.keras.layers.Flatten()(x)
    output = tf.keras.layers.Dense(1)(x)
    return tf.keras.Model([image_input, label_input], output, name="cDCGAN_discriminator")


class ConditionalDCGAN(tf.keras.Model):
    def __init__(self, generator, discriminator, noise_dim=NOISE_DIM):
        super().__init__()
        self.generator = generator
        self.discriminator = discriminator
        self.noise_dim = noise_dim
        self.gen_loss_tracker = tf.keras.metrics.Mean(name="generator_loss")
        self.disc_loss_tracker = tf.keras.metrics.Mean(name="discriminator_loss")

    @property
    def metrics(self):
        return [self.gen_loss_tracker, self.disc_loss_tracker]

    def compile(self, gen_optimizer, disc_optimizer, loss_fn):
        super().compile()
        self.gen_optimizer = gen_optimizer
        self.disc_optimizer = disc_optimizer
        self.loss_fn = loss_fn

    def train_step(self, data):
        real_images, labels = data
        batch_size = tf.shape(real_images)[0]
        noise = tf.random.normal((batch_size, self.noise_dim))

        with tf.GradientTape() as disc_tape:
            fake_images = self.generator([noise, labels], training=True)
            real_logits = self.discriminator([real_images, labels], training=True)
            fake_logits = self.discriminator([fake_images, labels], training=True)
            real_loss = self.loss_fn(tf.ones_like(real_logits), real_logits)
            fake_loss = self.loss_fn(tf.zeros_like(fake_logits), fake_logits)
            disc_loss = real_loss + fake_loss

        disc_grads = disc_tape.gradient(disc_loss, self.discriminator.trainable_variables)
        self.disc_optimizer.apply_gradients(zip(disc_grads, self.discriminator.trainable_variables))

        misleading_labels = tf.ones((batch_size, 1))
        noise = tf.random.normal((batch_size, self.noise_dim))
        sampled_labels = tf.random.uniform((batch_size,), minval=0, maxval=NUM_CLASSES, dtype=tf.int32)

        with tf.GradientTape() as gen_tape:
            generated_images = self.generator([noise, sampled_labels], training=True)
            generated_logits = self.discriminator([generated_images, sampled_labels], training=True)
            gen_loss = self.loss_fn(misleading_labels, generated_logits)

        gen_grads = gen_tape.gradient(gen_loss, self.generator.trainable_variables)
        self.gen_optimizer.apply_gradients(zip(gen_grads, self.generator.trainable_variables))

        self.gen_loss_tracker.update_state(gen_loss)
        self.disc_loss_tracker.update_state(disc_loss)
        return {
            "generator_loss": self.gen_loss_tracker.result(),
            "discriminator_loss": self.disc_loss_tracker.result(),
        }


def build_cdcgan():
    generator = build_generator()
    discriminator = build_discriminator()
    gan = ConditionalDCGAN(generator, discriminator, NOISE_DIM)
    gan.compile(
        gen_optimizer=tf.keras.optimizers.Adam(GAN_LR, beta_1=0.5),
        disc_optimizer=tf.keras.optimizers.Adam(GAN_LR, beta_1=0.5),
        loss_fn=tf.keras.losses.BinaryCrossentropy(from_logits=True),
    )
    return gan

# %% [markdown]
# ## 7. Train cDCGAN
# If you already have a trained generator, set `TRAIN_CDCGAN = False` and load it in the next cell.

# %%
TRAIN_CDCGAN = True
GENERATOR_PATH = OUTPUT_DIR / "models" / "cdcgan_generator.keras"

gan_ds = make_gan_dataset(train_df)
cdcgan = build_cdcgan()

if TRAIN_CDCGAN:
    gan_history = cdcgan.fit(gan_ds, epochs=GAN_EPOCHS)
    cdcgan.generator.save(GENERATOR_PATH)
else:
    cdcgan.generator = tf.keras.models.load_model(GENERATOR_PATH)

print("Generator path:", GENERATOR_PATH)

# %% [markdown]
# ## 8. Generate Synthetic Images
# Synthetic images are generated per class according to the requested proportions:
# - 25% of training count per class,
# - 50% of training count per class,
# - 100% of training count per class.

# %%
def tensor_to_uint8_image(x):
    x = (x + 1.0) * 127.5
    x = tf.clip_by_value(x, 0, 255)
    return tf.cast(x, tf.uint8).numpy()


def generate_synthetic_images(generator, train_df, proportions, output_root):
    synthetic_manifests = {}
    train_counts = train_df.groupby("class_name").size().to_dict()

    for proportion in proportions:
        prop_tag = f"p{int(proportion * 100)}"
        rows = []
        prop_dir = output_root / prop_tag
        prop_dir.mkdir(parents=True, exist_ok=True)

        for class_name in CLASS_NAMES:
            label = CLASS_TO_ID[class_name]
            n_to_generate = int(round(train_counts[class_name] * proportion))
            class_dir = prop_dir / class_name.replace(" ", "_")
            class_dir.mkdir(parents=True, exist_ok=True)

            generated = 0
            while generated < n_to_generate:
                current_batch = min(BATCH_SIZE, n_to_generate - generated)
                noise = tf.random.normal((current_batch, NOISE_DIM))
                labels = tf.fill((current_batch,), label)
                fake_batch = generator([noise, labels], training=False)

                for i in range(current_batch):
                    image = tf.image.resize(fake_batch[i], IMG_SIZE, method="bicubic")
                    image = tensor_to_uint8_image(image)
                    filename = f"{class_name.replace(' ', '_')}_{generated + i:05d}.png"
                    filepath = class_dir / filename
                    Image.fromarray(image).save(filepath)
                    rows.append(
                        {
                            "filepath": str(filepath),
                            "class_name": class_name,
                            "label": label,
                            "source": "synthetic_cdcgan",
                            "synthetic_proportion": proportion,
                        }
                    )
                generated += current_batch

        manifest = pd.DataFrame(rows)
        manifest_path = output_root / f"synthetic_manifest_{prop_tag}.csv"
        manifest.to_csv(manifest_path, index=False)
        synthetic_manifests[proportion] = manifest
        print(f"{prop_tag}: generated {len(manifest)} synthetic images -> {manifest_path}")

    return synthetic_manifests


synthetic_manifests = generate_synthetic_images(
    cdcgan.generator,
    train_df,
    SYNTHETIC_PROPORTIONS,
    OUTPUT_DIR / "synthetic",
)

# %% [markdown]
# ## 9. Real vs Synthetic Visual Comparison

# %%
def show_real_vs_synthetic(real_df, synthetic_df, class_name, n=5):
    real_sample = real_df[real_df["class_name"] == class_name].sample(n=min(n, len(real_df)), random_state=SEED)
    synthetic_sample = synthetic_df[synthetic_df["class_name"] == class_name].sample(
        n=min(n, len(synthetic_df)), random_state=SEED
    )

    plt.figure(figsize=(3 * n, 6))
    for i, (_, row) in enumerate(real_sample.iterrows(), start=1):
        image = Image.open(row["filepath"]).convert("RGB").resize(IMG_SIZE)
        plt.subplot(2, n, i)
        plt.imshow(image)
        plt.title(f"Real {class_name}")
        plt.axis("off")

    for i, (_, row) in enumerate(synthetic_sample.iterrows(), start=1):
        image = Image.open(row["filepath"]).convert("RGB").resize(IMG_SIZE)
        plt.subplot(2, n, n + i)
        plt.imshow(image)
        plt.title(f"Synthetic {class_name}")
        plt.axis("off")

    plt.tight_layout()
    plt.show()


for proportion, synth_df in synthetic_manifests.items():
    print(f"Synthetic proportion: {int(proportion * 100)}%")
    for class_name in CLASS_NAMES:
        show_real_vs_synthetic(train_df, synth_df, class_name, n=5)

# %% [markdown]
# ## 10. Optional FID Evaluation
# FID compares InceptionV3 feature statistics between real training images and generated synthetic images. Lower FID is generally better.
#
# FID is optional because it can be compute-heavy and may be unstable for very small datasets.

# %%
def load_image_for_fid(path):
    image = tf.io.read_file(path)
    image = tf.io.decode_image(image, channels=3, expand_animations=False)
    image = tf.image.resize(image, (299, 299))
    image = tf.cast(image, tf.float32)
    image = tf.keras.applications.inception_v3.preprocess_input(image)
    return image


def get_inception_activations(paths, model, batch_size=32):
    ds = tf.data.Dataset.from_tensor_slices(list(map(str, paths)))
    ds = ds.map(load_image_for_fid, num_parallel_calls=AUTOTUNE).batch(batch_size).prefetch(AUTOTUNE)
    activations = []
    for batch in ds:
        activations.append(model.predict(batch, verbose=0))
    return np.concatenate(activations, axis=0)


def calculate_fid_from_activations(real_acts, fake_acts):
    try:
        from scipy.linalg import sqrtm
    except Exception as exc:
        print("scipy is required for FID. Install scipy or skip FID.", exc)
        return np.nan

    mu1, sigma1 = real_acts.mean(axis=0), np.cov(real_acts, rowvar=False)
    mu2, sigma2 = fake_acts.mean(axis=0), np.cov(fake_acts, rowvar=False)
    diff = mu1 - mu2
    covmean = sqrtm(sigma1.dot(sigma2))
    if np.iscomplexobj(covmean):
        covmean = covmean.real
    fid = diff.dot(diff) + np.trace(sigma1 + sigma2 - 2.0 * covmean)
    return float(fid)


def compute_fid_table(train_df, synthetic_manifests):
    inception = tf.keras.applications.InceptionV3(
        include_top=False,
        pooling="avg",
        weights="imagenet",
        input_shape=(299, 299, 3),
    )
    rows = []
    for proportion, synth_df in synthetic_manifests.items():
        for class_name in CLASS_NAMES:
            real_paths = train_df[train_df["class_name"] == class_name]["filepath"].sample(
                n=min(FID_SAMPLE_LIMIT_PER_CLASS, (train_df["class_name"] == class_name).sum()),
                random_state=SEED,
            )
            fake_paths = synth_df[synth_df["class_name"] == class_name]["filepath"].sample(
                n=min(FID_SAMPLE_LIMIT_PER_CLASS, (synth_df["class_name"] == class_name).sum()),
                random_state=SEED,
            )
            real_acts = get_inception_activations(real_paths, inception)
            fake_acts = get_inception_activations(fake_paths, inception)
            fid = calculate_fid_from_activations(real_acts, fake_acts)
            rows.append(
                {
                    "synthetic_proportion": proportion,
                    "class_name": class_name,
                    "fid": fid,
                    "real_samples": len(real_paths),
                    "synthetic_samples": len(fake_paths),
                }
            )
            print(f"FID p={proportion:.2f}, {class_name}: {fid:.4f}")
    fid_df = pd.DataFrame(rows)
    fid_df.to_csv(OUTPUT_DIR / "tables" / "fid_results.csv", index=False)
    return fid_df


RUN_FID = True
fid_df = compute_fid_table(train_df, synthetic_manifests) if RUN_FID else pd.DataFrame()
display(fid_df)

# %% [markdown]
# ## 11. MobileNetV3 Classifier

# %%
def build_mobilenetv3_classifier(num_classes=NUM_CLASSES):
    base_model = tf.keras.applications.MobileNetV3Small(
        input_shape=(IMG_SIZE[0], IMG_SIZE[1], 3),
        include_top=False,
        weights="imagenet",
        pooling="avg",
        include_preprocessing=True,
    )
    base_model.trainable = False

    inputs = tf.keras.Input(shape=(IMG_SIZE[0], IMG_SIZE[1], 3))
    x = base_model(inputs, training=False)
    x = tf.keras.layers.Dropout(0.30)(x)
    outputs = tf.keras.layers.Dense(num_classes, activation="softmax")(x)
    model = tf.keras.Model(inputs, outputs, name="MobileNetV3Small_tuna_quality")

    model.compile(
        optimizer=tf.keras.optimizers.Adam(MOBILENET_LR),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )
    return model, base_model


def fine_tune_model(model, base_model, train_ds, val_ds, run_name):
    base_model.trainable = True

    # Keep early layers frozen and fine-tune the higher-level feature extractor.
    freeze_until = int(len(base_model.layers) * 0.70)
    for layer in base_model.layers[:freeze_until]:
        layer.trainable = False

    model.compile(
        optimizer=tf.keras.optimizers.Adam(MOBILENET_FINE_TUNE_LR),
        loss="sparse_categorical_crossentropy",
        metrics=["accuracy"],
    )

    callbacks = make_callbacks(f"{run_name}_fine_tune")
    history = model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=MOBILENET_FINE_TUNE_EPOCHS,
        callbacks=callbacks,
        verbose=1,
    )
    return history


def make_callbacks(run_name):
    checkpoint_path = OUTPUT_DIR / "models" / f"{run_name}.best.keras"
    return [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_accuracy",
            patience=7,
            mode="max",
            restore_best_weights=True,
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss",
            factor=0.2,
            patience=3,
            min_lr=1e-7,
            verbose=1,
        ),
        tf.keras.callbacks.ModelCheckpoint(
            filepath=checkpoint_path,
            monitor="val_accuracy",
            save_best_only=True,
            mode="max",
            verbose=0,
        ),
    ]


def plot_training_history(history, title, output_path=None):
    hist = pd.DataFrame(history.history)
    fig, axes = plt.subplots(1, 2, figsize=(12, 4))
    axes[0].plot(hist["loss"], label="train_loss")
    axes[0].plot(hist["val_loss"], label="val_loss")
    axes[0].set_title("Loss")
    axes[0].legend()

    axes[1].plot(hist["accuracy"], label="train_accuracy")
    axes[1].plot(hist["val_accuracy"], label="val_accuracy")
    axes[1].set_title("Accuracy")
    axes[1].legend()

    fig.suptitle(title)
    plt.tight_layout()
    if output_path:
        plt.savefig(output_path, dpi=200, bbox_inches="tight")
    plt.show()

# %% [markdown]
# ## 12. Evaluation Utilities

# %%
def predict_dataset(model, ds):
    y_true = []
    y_prob = []
    for images, labels in ds:
        probs = model.predict(images, verbose=0)
        y_prob.append(probs)
        y_true.append(labels.numpy())
    y_true = np.concatenate(y_true)
    y_prob = np.concatenate(y_prob)
    y_pred = np.argmax(y_prob, axis=1)
    return y_true, y_pred, y_prob


def measure_inference_time(model, ds, warmup_batches=2):
    batches = list(ds)
    if not batches:
        return np.nan, np.nan

    for images, _ in batches[:warmup_batches]:
        _ = model.predict(images, verbose=0)

    total_images = 0
    start = time.perf_counter()
    for images, _ in batches:
        _ = model.predict(images, verbose=0)
        total_images += int(images.shape[0])
    elapsed = time.perf_counter() - start
    return elapsed, (elapsed / total_images) * 1000.0


def get_model_size_mb(model, run_name):
    model_path = OUTPUT_DIR / "models" / f"{run_name}.keras"
    model.save(model_path)
    size_mb = model_path.stat().st_size / (1024 * 1024)
    return model_path, size_mb


def plot_confusion_matrices(y_true, y_pred, run_name):
    cm = confusion_matrix(y_true, y_pred, labels=list(range(NUM_CLASSES)))
    cm_norm = confusion_matrix(y_true, y_pred, labels=list(range(NUM_CLASSES)), normalize="true")

    fig, axes = plt.subplots(1, 2, figsize=(14, 5))
    sns.heatmap(cm, annot=True, fmt="d", cmap="Blues", xticklabels=CLASS_NAMES, yticklabels=CLASS_NAMES, ax=axes[0])
    axes[0].set_title("Confusion Matrix")
    axes[0].set_xlabel("Predicted")
    axes[0].set_ylabel("True")

    sns.heatmap(
        cm_norm,
        annot=True,
        fmt=".2f",
        cmap="Greens",
        xticklabels=CLASS_NAMES,
        yticklabels=CLASS_NAMES,
        ax=axes[1],
    )
    axes[1].set_title("Normalized Confusion Matrix")
    axes[1].set_xlabel("Predicted")
    axes[1].set_ylabel("True")

    plt.tight_layout()
    plot_path = OUTPUT_DIR / "plots" / f"{run_name}_confusion_matrices.png"
    plt.savefig(plot_path, dpi=200, bbox_inches="tight")
    plt.show()

    cm_df = pd.DataFrame(cm, index=CLASS_NAMES, columns=CLASS_NAMES)
    cm_norm_df = pd.DataFrame(cm_norm, index=CLASS_NAMES, columns=CLASS_NAMES)
    cm_df.to_csv(OUTPUT_DIR / "tables" / f"{run_name}_confusion_matrix.csv")
    cm_norm_df.to_csv(OUTPUT_DIR / "tables" / f"{run_name}_normalized_confusion_matrix.csv")
    return cm, cm_norm


def evaluate_classifier(model, test_ds, run_name, scenario, synthetic_proportion, uses_conventional_aug):
    y_true, y_pred, y_prob = predict_dataset(model, test_ds)
    report_dict = classification_report(
        y_true,
        y_pred,
        target_names=CLASS_NAMES,
        output_dict=True,
        zero_division=0,
    )
    report_df = pd.DataFrame(report_dict).transpose()
    report_df.to_csv(OUTPUT_DIR / "tables" / f"{run_name}_classification_report.csv")

    total_inference_s, inference_ms_per_image = measure_inference_time(model, test_ds)
    model_path, model_size_mb = get_model_size_mb(model, run_name)
    cm, cm_norm = plot_confusion_matrices(y_true, y_pred, run_name)

    metrics = {
        "run_name": run_name,
        "scenario": scenario,
        "synthetic_proportion": synthetic_proportion,
        "uses_conventional_augmentation": uses_conventional_aug,
        "accuracy": accuracy_score(y_true, y_pred),
        "precision_macro": precision_score(y_true, y_pred, average="macro", zero_division=0),
        "recall_macro": recall_score(y_true, y_pred, average="macro", zero_division=0),
        "f1_macro": f1_score(y_true, y_pred, average="macro", zero_division=0),
        "precision_weighted": precision_score(y_true, y_pred, average="weighted", zero_division=0),
        "recall_weighted": recall_score(y_true, y_pred, average="weighted", zero_division=0),
        "f1_weighted": f1_score(y_true, y_pred, average="weighted", zero_division=0),
        "total_inference_time_s": total_inference_s,
        "inference_ms_per_image": inference_ms_per_image,
        "model_size_mb": model_size_mb,
        "model_path": str(model_path),
    }
    return metrics, report_df

# %% [markdown]
# ## 13. Scenario Builder

# %%
def build_training_manifest_for_scenario(scenario, synthetic_proportion=None):
    if scenario in ["S1", "S2"]:
        df = train_df.copy()
    elif scenario in ["S3", "S4"]:
        if synthetic_proportion is None:
            raise ValueError("synthetic_proportion is required for S3 and S4.")
        synth_df = synthetic_manifests[synthetic_proportion].copy()
        df = pd.concat([train_df.copy(), synth_df], ignore_index=True)
    else:
        raise ValueError(f"Unknown scenario: {scenario}")

    df = df.sample(frac=1.0, random_state=SEED).reset_index(drop=True)
    return df


def get_experiment_plan():
    plan = [
        {"scenario": "S1", "synthetic_proportion": 0.0, "use_aug": False},
        {"scenario": "S2", "synthetic_proportion": 0.0, "use_aug": True},
    ]
    for proportion in SYNTHETIC_PROPORTIONS:
        plan.append({"scenario": "S3", "synthetic_proportion": proportion, "use_aug": False})
    for proportion in SYNTHETIC_PROPORTIONS:
        plan.append({"scenario": "S4", "synthetic_proportion": proportion, "use_aug": True})
    return plan


experiment_plan = get_experiment_plan()
pd.DataFrame(experiment_plan)

# %% [markdown]
# ## 14. Train and Evaluate All MobileNetV3 Scenarios
# This cell saves every model, history, classification report, confusion matrix, and final metrics table.

# %%
all_results = []
all_histories = {}
test_ds = make_classifier_dataset(test_df, shuffle=False, augment=False)
val_ds = make_classifier_dataset(val_df, shuffle=False, augment=False)

for item in experiment_plan:
    scenario = item["scenario"]
    synthetic_proportion = item["synthetic_proportion"]
    use_aug = item["use_aug"]
    prop_tag = f"p{int(synthetic_proportion * 100)}"
    run_name = f"{scenario}_{prop_tag}_{'aug' if use_aug else 'noaug'}"

    print("=" * 80)
    print(f"Training {run_name}")

    scenario_train_df = build_training_manifest_for_scenario(
        scenario=scenario,
        synthetic_proportion=synthetic_proportion if synthetic_proportion > 0 else None,
    )
    scenario_train_df.to_csv(OUTPUT_DIR / "splits" / f"{run_name}_train_manifest.csv", index=False)
    display(scenario_train_df.groupby(["source", "class_name"]).size().rename("count").to_frame())

    train_ds = make_classifier_dataset(scenario_train_df, shuffle=True, augment=use_aug)
    model, base_model = build_mobilenetv3_classifier()

    callbacks = make_callbacks(run_name)
    history = model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=MOBILENET_EPOCHS,
        callbacks=callbacks,
        verbose=1,
    )
    all_histories[run_name] = history.history
    plot_training_history(history, run_name, OUTPUT_DIR / "plots" / f"{run_name}_training_history.png")

    if MOBILENET_FINE_TUNE_EPOCHS > 0:
        ft_history = fine_tune_model(model, base_model, train_ds, val_ds, run_name)
        all_histories[f"{run_name}_fine_tune"] = ft_history.history

    metrics, report_df = evaluate_classifier(
        model=model,
        test_ds=test_ds,
        run_name=run_name,
        scenario=scenario,
        synthetic_proportion=synthetic_proportion,
        uses_conventional_aug=use_aug,
    )
    all_results.append(metrics)

    tf.keras.backend.clear_session()
    gc.collect()

results_df = pd.DataFrame(all_results).sort_values(["scenario", "synthetic_proportion"])
results_df.to_csv(OUTPUT_DIR / "tables" / "mobilenetv3_all_results.csv", index=False)

with open(OUTPUT_DIR / "tables" / "training_histories.json", "w", encoding="utf-8") as f:
    json.dump(all_histories, f, indent=2)

display(results_df)

# %% [markdown]
# ## 15. Final Comparison Table

# %%
comparison_cols = [
    "run_name",
    "scenario",
    "synthetic_proportion",
    "uses_conventional_augmentation",
    "accuracy",
    "precision_macro",
    "recall_macro",
    "f1_macro",
    "precision_weighted",
    "recall_weighted",
    "f1_weighted",
    "inference_ms_per_image",
    "model_size_mb",
]

comparison_df = results_df[comparison_cols].copy()
comparison_df["synthetic_proportion_percent"] = (comparison_df["synthetic_proportion"] * 100).astype(int)
comparison_df = comparison_df.sort_values(["f1_macro", "accuracy"], ascending=False)
comparison_df.to_csv(OUTPUT_DIR / "tables" / "final_comparison_table.csv", index=False)
display(comparison_df)

best_row = comparison_df.iloc[0]
print("Best run by macro F1:")
display(best_row.to_frame().T)

# %% [markdown]
# ## 16. Comparison Plots

# %%
def plot_metric_bar(df, metric, title):
    plt.figure(figsize=(12, 5))
    plot_df = df.copy()
    plot_df["label"] = plot_df["scenario"] + " " + (plot_df["synthetic_proportion"] * 100).astype(int).astype(str) + "%"
    sns.barplot(data=plot_df, x="label", y=metric, hue="uses_conventional_augmentation")
    plt.xticks(rotation=35, ha="right")
    plt.title(title)
    plt.ylim(0, 1.0 if metric not in ["inference_ms_per_image", "model_size_mb"] else None)
    plt.tight_layout()
    out = OUTPUT_DIR / "plots" / f"comparison_{metric}.png"
    plt.savefig(out, dpi=200, bbox_inches="tight")
    plt.show()


for metric in ["accuracy", "precision_macro", "recall_macro", "f1_macro"]:
    plot_metric_bar(results_df, metric, f"MobileNetV3 Comparison: {metric}")

plt.figure(figsize=(10, 5))
line_df = results_df[results_df["scenario"].isin(["S3", "S4"])].copy()
line_df["synthetic_percent"] = line_df["synthetic_proportion"] * 100
sns.lineplot(
    data=line_df,
    x="synthetic_percent",
    y="f1_macro",
    hue="scenario",
    style="uses_conventional_augmentation",
    marker="o",
)
plt.title("Effect of cDCGAN Synthetic Proportion on Macro F1")
plt.xlabel("Synthetic proportion per class (%)")
plt.ylabel("Macro F1")
plt.ylim(0, 1)
plt.tight_layout()
plt.savefig(OUTPUT_DIR / "plots" / "synthetic_proportion_vs_f1_macro.png", dpi=200, bbox_inches="tight")
plt.show()

# %% [markdown]
# ## 17. Result Saving Summary

# %%
print("Saved outputs:")
for path in sorted(OUTPUT_DIR.rglob("*")):
    if path.is_file():
        print(path)

# %% [markdown]
# ## 18. Thesis Bab 4 Interpretation Template
#
# Use this template after running the notebook and replacing the bracketed placeholders with your actual results.
#
# ### 4.x Hasil Pembagian Dataset
# Dataset asli dibagi terlebih dahulu menjadi data latih, validasi, dan uji dengan rasio 60:20:20 secara stratified berdasarkan kelas Grade A, Grade B, dan Grade C. Pembagian ini dilakukan sebelum proses augmentasi maupun pembangkitan data sintetis agar data validasi dan data uji tetap merepresentasikan citra asli. Dengan demikian, evaluasi akhir model dilakukan hanya pada data uji asli sehingga tidak terjadi kebocoran data dari proses augmentasi.
#
# ### 4.x Hasil Pelatihan cDCGAN
# Model cDCGAN dilatih menggunakan data latih asli dengan label kelas sebagai kondisi masukan. Citra sintetis dihasilkan untuk setiap kelas dengan proporsi 25%, 50%, dan 100% dari jumlah data latih per kelas. Evaluasi cDCGAN dilakukan melalui perbandingan visual antara citra asli dan sintetis, nilai FID, serta dampaknya terhadap performa klasifikasi MobileNetV3. Confusion matrix tidak digunakan untuk mengevaluasi cDCGAN karena cDCGAN merupakan model generatif, bukan model klasifikasi.
#
# ### 4.x Hasil Klasifikasi MobileNetV3
# Berdasarkan hasil pengujian, skenario terbaik diperoleh pada `[nama_skenario]` dengan akurasi `[akurasi]`, precision macro `[precision]`, recall macro `[recall]`, dan F1-score macro `[f1]`. Hasil ini menunjukkan bahwa `[interpretasi: data sintetis meningkatkan/tidak meningkatkan]` performa klasifikasi dibandingkan baseline S1 yang hanya menggunakan data asli.
#
# ### 4.x Analisis Kontribusi cDCGAN
# Perbandingan S1, S2, S3, dan S4 menunjukkan bahwa penggunaan data sintetis cDCGAN pada proporsi `[25/50/100]%` memberikan perubahan performa sebesar `[selisih]` terhadap baseline. Jika S3 atau S4 lebih tinggi daripada S1 dan S2, maka data sintetis berkontribusi positif dalam memperkaya variasi data latih. Namun, jika performa menurun pada proporsi sintetis yang lebih besar, hal tersebut dapat mengindikasikan bahwa kualitas visual atau distribusi citra sintetis belum sepenuhnya menyerupai data asli.
#
# ### 4.x Analisis Confusion Matrix
# Confusion matrix pada model terbaik menunjukkan bahwa kelas `[kelas]` memiliki tingkat kesalahan klasifikasi tertinggi, terutama terhadap kelas `[kelas tujuan]`. Hal ini dapat disebabkan oleh kemiripan karakteristik visual antar grade tuna, seperti warna daging, tekstur, dan pola serat. Normalized confusion matrix digunakan untuk melihat proporsi kesalahan pada masing-masing kelas secara lebih seimbang.
#
# ### 4.x Kesimpulan Eksperimen
# Secara keseluruhan, eksperimen ini menunjukkan bahwa cDCGAN dapat digunakan sebagai metode augmentasi sintetis untuk mendukung klasifikasi kualitas daging tuna, tetapi kontribusinya bergantung pada kualitas citra sintetis dan proporsi penambahannya. Evaluasi downstream classification menjadi indikator utama karena tujuan akhir penelitian adalah meningkatkan performa MobileNetV3 dalam mengidentifikasi Grade A, Grade B, dan Grade C.
